// A missing PDF must never produce a broken download link. Check the file, not
// a hand-maintained availability flag, and tolerate hosts without HEAD support.
export async function pdfStatus(url,fetcher=fetch){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
    const options={cache:'no-cache',signal:controller.signal};
    const head=await fetcher(url,{...options,method:'HEAD'});
    if(head.status===404||head.status===410)return 'missing';
    if(head.ok&&head.headers.get('content-type')?.split(';')[0].trim()==='application/pdf')return 'ready';
    if(!head.ok&&![405,501].includes(head.status))return 'error';
    // Read at most the first returned chunk and cancel; never buffer a large PDF.
    const response=await fetcher(url,{...options,headers:{Range:'bytes=0-4'}});
    if(response.status===404||response.status===410)return 'missing';
    if(!response.ok)return 'error';
    const reader=response.body?.getReader();if(!reader)return 'error';
    const signature=[];
    try{while(signature.length<5){const {done,value}=await reader.read();if(done)break;for(const byte of value){signature.push(byte);if(signature.length===5)break;}}}
    finally{await reader.cancel();}
    return String.fromCharCode(...signature)==='%PDF-'?'ready':'missing';
  }catch{return 'error';}finally{clearTimeout(timer);}
}

async function refreshManuals(){
  const button=document.getElementById('manualRefresh');button.disabled=true;
  await Promise.all([...document.querySelectorAll('[data-manual]')].map(async card=>{
    const status=card.querySelector('.manual-status'),actions=card.querySelector('.manual-actions');
    card.setAttribute('aria-busy','true');status.textContent='PDFを確認中…';actions.hidden=true;
    const state=await pdfStatus(`manuals/${card.dataset.manual}.pdf`);
    status.dataset.status=state;
    status.textContent=state==='ready'?'公開中 · PDF':state==='missing'?'準備中 · 公開後にここから読めます。':'掲載状況を確認できませんでした。再確認してください。';
    actions.hidden=state!=='ready';card.setAttribute('aria-busy','false');
  }));
  button.disabled=false;
}

if(typeof document!=='undefined'){
  document.getElementById('manualRefresh').addEventListener('click',refreshManuals);
  refreshManuals();
}
