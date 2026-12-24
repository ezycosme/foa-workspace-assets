'use strict';
(()=>{
 const intro=document.getElementById('foa-intro'),header=document.getElementById('workspace-header');
 const panels=[...document.querySelectorAll('[role="tabpanel"]')];
 function open(tool='skills'){
  intro.hidden=true;document.body.classList.remove('intro-active');header.inert=false;panels.forEach(p=>p.inert=false);switchTool(tool);document.getElementById('tab-'+tool).focus();window.scrollTo(0,0);
 }
 function home(){intro.hidden=false;document.body.classList.add('intro-active');header.inert=true;panels.forEach(p=>p.inert=true);window.scrollTo(0,0);intro.querySelector('[data-enter-workspace]').focus()}
 panels.forEach(p=>p.inert=true);
 document.querySelectorAll('[data-enter-workspace]').forEach(b=>b.addEventListener('click',()=>open()));
 document.querySelectorAll('[data-enter-tool]').forEach(b=>b.addEventListener('click',()=>open(b.dataset.enterTool)));
 document.getElementById('intro-home').addEventListener('click',home);
 document.getElementById('open-auto').onclick=()=>{open('skills');document.querySelector('#nav .hunt-link').click();document.getElementById('job-hunt').shadowRoot.getElementById('local-view').click()};
 FOAJobs.start(document.getElementById('job-hunt'));
 if(location.hash==='#job-hunt'){
  open('skills');
  document.querySelector('#nav .hunt-link').click();
 }
})();
