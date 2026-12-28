// Surface startup errors instead of leaving an endless loading screen.
const loading=document.querySelector("#loading");
let settled=false;
function showFailure(message){
  if(!loading.isConnected)return;
  loading.textContent="";
  const title=document.createElement("div");
  title.textContent="No se pudo iniciar CDMX LIFE RPG (V10)";
  const detail=document.createElement("div");
  detail.style.cssText="font-size:12px;max-width:300px;overflow-wrap:anywhere;margin:10px auto";
  detail.textContent=String(message);
  const retry=document.createElement("button");
  retry.textContent="Reintentar";
  retry.style.cssText="padding:10px 18px;border:1px solid #ddd;border-radius:8px;background:#234c40;color:white;pointer-events:auto";
  retry.onclick=()=>{const url=new URL(location.href);url.searchParams.set("retry",Date.now());location.replace(url.href);};
  loading.style.pointerEvents="auto";loading.append(title,detail,retry);
}
const watchdog=setTimeout(()=>{if(!settled)showFailure("El inicio tardó demasiado. Comprueba la conexión y reintenta.");},25000);
try{
  await import("./main.js?v=tepito-grid10");
  settled=true;
  clearTimeout(watchdog);
  if(loading.isConnected)showFailure("No se completó la primera escena.");
}catch(error){
  settled=true;clearTimeout(watchdog);
  showFailure(error?.message||error);
  console.error("CDMX startup",error);
}
