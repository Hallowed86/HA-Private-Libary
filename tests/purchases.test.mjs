import assert from "node:assert/strict";
import {test} from "node:test";
import {purchasingTotals, purchaseStatistics, calendarEventsForOrders, ordersWithCalendar, sortOrders, purchaseSourceLabel, skipUsage, usedSkips} from "../custom_components/private_library/www/purchases.js";
import {shelfGroups} from "../custom_components/private_library/www/shelf.js";
import {completedInPeriod, pagesPerDay, readingStreaks, yearToDateAverage} from "../custom_components/private_library/www/reading-summary.js";
import {setLanguage} from "../custom_components/private_library/www/i18n.js?v=1.3.6";

test("linked purchases are counted once and assigned by their relevant date", () => {
  const purchase = {purchase_price:"18.95", purchase_date:"2026-02-14"};
  const books = [{}, {...purchase,disposition:"sold",disposition_date:"2026-03-10",sale_price:"11.55"}, {...purchase, purchase_source:"order:o1"}, {...purchase, purchase_source:"subscription:s1:2026-02"}];
  const orders = {o1:{status:"shipped", ordered:"2026-02-20", price:"29.90"}, o2:{status:"cancelled", ordered:"2026-02-20", price:"9"}};
  const subscriptions = {s1:{status:"cancelled", months:{
    "2026-01":{decision:"keep", paid:"2026-02-01", price:"10.10"},
    "2026-02":{decision:"sold", paid:"2026-02-28", price:"24.50"},
    "2026-03":{decision:"skip", paid:"2026-03-01", price:"20"},
    "2026-04":{decision:"keep", paid:"", price:"20"}
  }}, waiting:{status:"waiting",months:{
    "2026-02":{decision:"keep", paid:"2026-02-20", price:"12.00"}
  }}};
  const rows = purchasingTotals(books, {orders, subscriptions}, 2026);
  assert.deepEqual(rows[1], {books:1895, orders:2990, subscriptions:3460, revenue:0, skip:0, keep:0, sold:1});
  assert.equal(rows[0].keep, 1);
  assert.equal(rows[2].skip, 1);
  assert.equal(rows[2].revenue, 1155);
  assert.equal(rows[2].subscriptions, 0);
  assert.equal(rows[3].subscriptions, 0);
  assert.equal(purchasingTotals(books, undefined, 2025)[1].books, 0);
});

test("annual skips span the year boundary and consecutive skips bridge both directions", () => {
  const months = Object.fromEntries(["2025-01","2025-02","2025-11","2025-12","2026-01","2026-02","2026-04"]
    .map(month => [month,{decision:"skip"}]));
  assert.deepEqual(skipUsage(months, "2026-01"), {annual:4, consecutive:3});
});

test("shelf keeps volumes together in numeric order and separates identical series by author", () => {
  const [a,b,c,d] = [
    {series:"Beispiel", author:"A", volume:"10"}, {title:"Standalone"},
    {series:" Beispiel ", author:"a", volume:"2"}, {series:"Beispiel", author:"B", volume:"1"}
  ];
  assert.deepEqual([...shelfGroups([a,b,c,d])].map(group => group.books), [[c,a],[b],[d]]);
});

test("purchase statistics follow the Home Assistant language", () => {
  setLanguage("en-GB");
  assert.match(purchaseStatistics([], undefined, 2026), /Book spending and subscription decisions/);
  setLanguage("de-DE");
  assert.match(purchaseStatistics([], undefined, 2026), /Buchausgaben und Abo-Entscheidungen/);
});

test("used skips count the current month and stop a consecutive run after a recorded keep", () => {
  const skips = {
    "2025-12":{decision:"skip"},
    "2026-03":{decision:"skip"},
    "2026-10":{decision:"skip"},
    "2026-11":{decision:"skip"}
  };
  assert.deepEqual(usedSkips(skips, "2026-12"), {annual:3, consecutive:2});
  assert.deepEqual(usedSkips({...skips, "2026-12":{decision:"skip"}}, "2026-12"), {annual:4, consecutive:3});
  assert.deepEqual(usedSkips({...skips, "2026-12":{decision:"keep"}}, "2026-12"), {annual:3, consecutive:0});
});


test("reading periods include end months and sort by most recent completion", () => {
  const books = ["2026-02-20","2026-03-25","2026-01-08","2026-04-04","2025-03-25"]
    .map(read_at => ({title:read_at,read_at}));
  assert.deepEqual(completedInPeriod(books, {year:2026,month:"01",endMonth:"03",day:""}).map(book=>book.read_at),
    ["2026-03-25","2026-02-20","2026-01-08"]);
});

test("year-to-date uses elapsed calendar days, including leap day and today", () => {
  const daily = pagesPerDay([{mode:"read",log:{a:{date:"2024-01-01",pages:100},b:{date:"2024-02-29",pages:20},c:{date:"2024-03-01",pages:50}}},
    {mode:"audio",log:{d:{date:"2024-02-29",pages:200}}}]);
  assert.deepEqual(yearToDateAverage([...daily].map(([date,pages])=>({date,pages})), "2024-02-29"),
    {pages:120,elapsedDays:60,average:2});
});

test("calendar orders supplement the overview without duplicating a unique purchase", () => {
  const orders = {o1:{id:"o1",title:"Atlas",status:"shipped",price:"23.45"}};
  const pending = {kind:"box",ordered:true,arrived_on:""};
  const events = [{...pending,id:"a",title:" atlas "},{...pending,id:"b",title:"Wolken"},
    {...pending,id:"c",title:"Bibliothek",arrived_on:"2026-03-11"},{...pending,id:"d",title:"Archiv",ordered:false}];
  const combined = ordersWithCalendar(orders, events);
  assert.deepEqual(Object.keys(combined), ["o1","calendar:b","calendar:c"]);
  assert.equal(combined.o1.price, "23.45");
  assert.equal(combined.o1.calendarEventId, "a");
  assert.equal(combined["calendar:b"].status, "ordered");
  assert.equal(combined["calendar:c"].status, "delivered");
  assert.equal(purchaseSourceLabel({orders:combined}, "order:calendar:b"), "Vorbestellung · Wolken");
  assert.equal(ordersWithCalendar(orders, [events[0], {...events[0], arrived_on:"2026-03-11",id:"other"}]).o1.status, "shipped");
});

test("USD spending, payments and sale proceeds stay separate from legacy EUR", () => {
  const books = [{purchase_date:"2026-03-01",purchase_price:"10.25"},
    {purchase_date:"2026-03-01",purchase_price:"3.75",purchase_currency:"USD",disposition:"sold",
      disposition_date:"2026-03-02",sale_price:"1.25",sale_currency:"USD"}];
  const purchases = {orders:{a:{ordered:"2026-03-01",price:"7.00",currency:"USD",status:"ordered"}},
    subscriptions:{s:{status:"active",currency:"USD",months:{
      "2026-02":{decision:"keep",price:"2.00",paid:"2026-03-01"},
      "2026-03":{decision:"keep",price:"4.00",currency:"USD",paid:"2026-03-01"}
    }}}};
  assert.deepEqual(purchasingTotals(books,purchases,2026,"EUR")[2],
    {books:1025,orders:0,subscriptions:200,revenue:0,skip:0,keep:1,sold:0});
  assert.deepEqual(purchasingTotals(books,purchases,2026,"USD")[2],
    {books:375,orders:700,subscriptions:400,revenue:125,skip:0,keep:1,sold:0});
});

test("standalone preorder delivery spans months and an edited order keeps its identity", () => {
  const orders = {legacy:{id:"legacy",title:"Atlas",status:"shipped",price:"23.45",
    ordered:"2024-01-18",delivery_from:"2024-02",delivery_to:"2024-03",
    notes:"Keep the notes",history:[{status:"shipped"}]}};
  const virtual = calendarEventsForOrders(orders, {})["purchase:legacy"];
  assert.equal(virtual.delivery_start,"2024-02-01");
  assert.equal(virtual.delivery_end,"2024-03-31");
  const event = {...virtual,id:"event",title:"Atlas II",price:"26.10",
    delivery_start:"2024-03-06",order_status:"delivered",arrived_on:"2024-03-08",
    order_history:[{status:"delivered"}]};
  const combined = ordersWithCalendar(orders,[event]);
  assert.deepEqual(Object.keys(combined),["legacy"]);
  assert.equal(combined.legacy.title,"Atlas II");
  assert.equal(combined.legacy.notes,"Keep the notes");
  assert.equal(combined.legacy.status,"delivered");
  assert.deepEqual(combined.legacy.history.map(item=>item.status),["shipped","delivered"]);
  assert.equal(calendarEventsForOrders(orders,{event}).event.delivery_start,"2024-03-06");
});

test("preorder sorting keeps records with missing dates at the end", () => {
  const orders = [
    {title:"Atlas",ordered:"2026-03-01"},
    {title:"Wolke",ordered:"2026-03-05",delivery_from:"2027-01"},
    {title:"Sonne",delivery_from:"2026-12"}
  ];
  const titles = sort => sortOrders(orders,sort).map(order=>order.title);
  assert.deepEqual(titles("title"),["Atlas","Sonne","Wolke"]);
  assert.deepEqual(titles("delivery"),["Sonne","Wolke","Atlas"]);
  assert.deepEqual(titles("order"),["Wolke","Atlas","Sonne"]);
});

test("audio contributes to pixels and a rounded zero still keeps a streak alive", () => {
  const entries = [
    {source:"owned",mode:"read",log:{a:{date:"2024-02-28",pages:50},b:{date:"2024-02-29",pages:10}}},
    {source:"borrowed",mode:"audio",log:{c:{date:"2024-02-29",pages:67},d:{date:"2024-03-01",pages:0,position:30},
      e:{date:"2024-03-07",pages:10}}}
  ];
  assert.equal(pagesPerDay(entries,true).get("2024-02-29"),77);
  assert.equal(pagesPerDay(entries).get("2024-02-29"),10);
  const run = {start:"2024-02-28",end:"2024-03-01",days:3};
  assert.deepEqual(readingStreaks(entries,"2024-03-02"),{current:run,longest:run,past:[]});
  assert.deepEqual(readingStreaks(entries,"2024-03-03"),{current:null,longest:run,past:[run]});
});
