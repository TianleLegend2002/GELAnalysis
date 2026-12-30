'use strict'
function keyDialog(){
 modal='key'
 const keyInput=input('secret','','','password','maxlength="500" autocomplete="new-password" spellcheck="false"')
 const modelInput=input('modelId','',model,'text','maxlength="100" autocomplete="off" spellcheck="false"')
 const buttons=btn('settings','',t('返回','Back'),'btn')+btn('saveKey','check',t('本次使用','Use for session'),'btn primary')
 const clear=hasKey?btn('clearKey','trash',t('清除密钥','Clear key'),'textbtn'):''
 dialog('OpenAI API',`<div class="stack">${field(hasKey?t('API Key（已设置）','API key (set)'):'API Key',keyInput)}${field(t('模型 ID','Model ID'),modelInput)}</div>`,
  `<div>${clear}</div><div class="actions">${buttons}</div>`,'narrow')
 $('#secret').focus()
}
function editKey(clear){
 const key=value('secret'),newModel=value('modelId')
 if(!clear){
  if((!hasKey&&!key)||(key&&!/^[\x21-\x7e]{1,500}$/.test(key))){toast(t('请检查密钥。','Check the key.'),true);return}
  if(!/^[a-zA-Z0-9:./_-]{1,100}$/.test(newModel)){toast(t('请检查模型 ID。','Check the model ID.'),true);return}
 }
 $('#secret').value=''
 bridge('key',JSON.stringify(clear?{clear:true}:{key,model:newModel}))
 settings()
}
document.addEventListener('keydown',event=>{
 if(modal==='key'&&event.key==='Enter'&&!event.isComposing&&['secret','modelId'].includes(event.target.id)){
  event.preventDefault();editKey(false)
 }
})
