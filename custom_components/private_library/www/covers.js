// Storage budget: 10,000 covers * max ~85,000 Base64 bytes < 1 GB total.
// Data URLs contain Base64 (+~33%); keep each encoded cover below 85,000 chars.
const MAX_ENCODED = 85000;
const MAX_IMAGE_BYTES = 62000;


/** Decode a book-cover image without relying solely on Safari Image.decode().
 * Both own file uploads and remote covers use this routine. */
export async function decodeCoverImage(source) {
  if (!(source instanceof Blob) && (typeof source !== "string" || !source)) {
    throw new Error("Keine gültige Coverdatei ausgewählt.");
  }
  let blob = source instanceof Blob ? source : null;
  let bitmapError = null;
  if (typeof createImageBitmap === "function") {
    try {
      if (!blob) {
        const response = await fetch(source);
        if (!response.ok) throw new Error("Bilddaten nicht lesbar");
        blob = await response.blob();
      }
      const bitmap = await createImageBitmap(blob);
      if (bitmap.width && bitmap.height) return bitmap;
      bitmap.close();
    } catch (error) { bitmapError = error; }
  }
  const url = source instanceof Blob ? URL.createObjectURL(source) : source;
  try {
    return await new Promise((resolve, reject) => {
      const photo = new Image();
      photo.onload = () => photo.naturalWidth && photo.naturalHeight
        ? resolve(photo) : reject(new Error("Bild hat keine gültigen Maße."));
      photo.onerror = () => reject(new Error("Bild konnte auf diesem Gerät nicht geöffnet werden. Bitte JPG, PNG oder WebP auswählen; HEIC gegebenenfalls zuvor als JPG exportieren."));
      photo.src = url;
      if (photo.complete && photo.naturalWidth) resolve(photo);
    });
  } catch (error) {
    if (bitmapError && /load failed/i.test(String(error))) {
      throw new Error("Bild konnte nicht dekodiert werden. Bitte die Datei als JPG oder PNG auswählen.");
    }
    throw error;
  } finally {
    if (source instanceof Blob) URL.revokeObjectURL(url);
  }
}

export async function shrinkCover(source, maxEncoded = MAX_ENCODED) {
  if (!(source instanceof Blob) && (typeof source !== "string" || !source)) throw new Error("Coverbild fehlt.");
  // Preserve already-small JPEG/PNG/WebP without recompression.
  if (typeof source === "string" && /^data:image\/(?:jpeg|png|webp);base64,/i.test(source)) {
    const size = Math.floor((source.length-source.indexOf(",")-1)*3/4);
    if (size <= MAX_IMAGE_BYTES && source.length <= maxEncoded) return source;
  }
  const photo = await decodeCoverImage(source);
  const originalWidth = photo.naturalWidth || photo.width;
  const originalHeight = photo.naturalHeight || photo.height;
  if (!originalWidth || !originalHeight) throw new Error("Cover enthält keine gültigen Bilddaten.");
  let width = Math.min(400,originalWidth);
  const aspect=originalHeight/originalWidth;
  // Keep shrinking until the budget is reached. No arbitrary minimum dimensions.
  for (let pass=0;pass<18;pass++) {
    const height=Math.max(1,Math.round(width*aspect));
    const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
    canvas.getContext("2d").drawImage(photo,0,0,width,height);
    for (const type of ["image/webp","image/jpeg"]) {
      for (const quality of [.85,.7,.55,.4,.28,.18,.1]) {
        const result=canvas.toDataURL(type,quality);
        if(result.startsWith("data:"+type) && result.length<=maxEncoded) {
          if (typeof photo.close === "function") photo.close();
          return result;
        }
      }
    }
    if(width<=32)break;
    width=Math.max(32,Math.round(width*.8));
  }
  throw new Error("Cover überschreitet auch nach starker Verkleinerung das Speicherbudget.");
}

export async function remoteCover(url) {
  if(!/^https:\/\//i.test(url))return "";
  try {
    const response=await fetch(url,{mode:"cors",credentials:"omit"});
    if(!response.ok)return "";
    const type=response.headers.get("content-type")||"";
    if(!type.startsWith("image/"))return "";
    const blob=await response.blob();if(blob.size>8*1024*1024)return "";
    const object=URL.createObjectURL(blob);
    try{return await shrinkCover(object);}finally{URL.revokeObjectURL(object);}
  } catch{return "";}
}
