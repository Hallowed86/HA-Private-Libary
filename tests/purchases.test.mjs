import assert from "node:assert/strict";
import {test} from "node:test";
import {purchasingTotals, purchaseStatistics, skipUsage, usedSkips} from "../custom_components/private_library/www/purchases.js";
import {shelfGroups} from "../custom_components/private_library/www/shelf.js";
import {setLanguage} from "../custom_components/private_library/www/i18n.js?v=1.1.0";

test("linked purchases are counted once and assigned by their relevant date", () => {
  const purchase = {purchase_price:"18.95", purchase_date:"2026-02-14"};
  const books = [{}, purchase, {...purchase, purchase_source:"order:o1"}, {...purchase, purchase_source:"subscription:s1:2026-02"}];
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
  assert.deepEqual(rows[1], {books:1895, orders:2990, subscriptions:3460, skip:0, keep:0, sold:1});
  assert.equal(rows[0].keep, 1);
  assert.equal(rows[2].skip, 1);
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
