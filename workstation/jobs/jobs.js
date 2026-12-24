// Job Hunt is loaded in Skill Files. No saved applications, credentials or résumé data.
const FOAJobs = (() => {
  'use strict';
  const HOUR = 3600000;
  const board = 'OnlineJobs.ph';
  const hosts = {
    [board]: ['www.onlinejobs.ph','/jobseekers/job/'],
    Jobicy: ['jobicy.com','/jobs/'],
    'We Work Remotely': ['weworkremotely.com','/remote-jobs/'],
    'Remote OK': ['remoteok.com','/remote-jobs/']
  };
  // The board's published time is mandatory. Never substitute a fetch/update time.
  function published(s) {
    if (typeof s !== 'string') return NaN;
    const iso = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/i.exec(s);
    if (iso && new Date(iso[1]+'T00:00:00Z').toJSON()?.slice(0,10)===iso[1]) return Date.parse(s);
    if (/^[A-Z][a-z]{2}, \d{1,2} [A-Z][a-z]{2} \d{4} \d\d:\d\d:\d\d (?:GMT|[+-]\d{4})$/.test(s)) {
      const n=Date.parse(s);
      if(Number.isFinite(n) && new Date(n).toUTCString().slice(0,16)===s.slice(0,16) && /(?:GMT|\+0000)$/.test(s))return n;
    }
    return NaN;
  }
  function fresh(job, now, hours=48) {
    if(!Number.isFinite(job.posted))return false;
    const age = now-job.posted;
    return age>=0 && age<=Math.min(hours,48)*HOUR && (!job.expires || job.expires>now);
  }
  function validURL(source, raw) {
    try {
      const u=new URL(raw), [host,path]=hosts[source];
      if(u.protocol==='https:' && !u.username && !u.password && !u.port &&
         u.hostname===host && u.pathname.startsWith(path) && u.pathname.length>path.length)return u.href;
    }catch{}
    return '';
  }
  // Detached template content stays inert. Neither pasted nor network HTML enters the app.
  function fragment(html) {
    const t=document.createElement('template');
    t.innerHTML=html;
    return t.content;
  }
  const clean = text => String(text || '').replace(/\s+/g,' ').trim();
  const plain = s => clean(fragment(String(s || '')).textContent);
  const groups=['All matches','GHL & funnels','CRM & automation','Sales operations','Training'];
  const rules=[
    [1,'GoHighLevel',/\b(?:go[ -]?high[ -]?level|ghl|highlevel|funnelgenie)\b/i,10],
    [1,'Funnels',/\b(?:funnels?|clickfunnels|funnelbuilding)\b/i,8],
    [1,'Landing pages',/\b(?:landing pages?|lead capture (?:pages?|forms?))\b/i,7],
    [2,'CRM',/\bcrm\b|customer relationship management/i,6],
    [2,'Automation',/\b(?:(?:marketing|crm|email|workflow|sales|lead|ai|business process) automations?|automated workflows?|automation (?:specialist|builder)|workflows?)\b/i,6],
    [2,'Lead follow-up',/\b(?:lead (?:follow[ -]?up|nurturing|management)|sales pipelines?|pipeline management)\b/i,4],
    [3,'Sales operations',/\b(?:sales (?:operations?|ops|coordinat\w*|support|administrat\w*|forecasting)|revenue (?:ops|operations)|salesops|revops)\b/i,4],
    [3,'Sales management',/\b(?:(?:area|regional|territory|district|retail|cluster|channel|field) (?:sales )?(?:manager|supervisor|lead)|sales (?:manager|supervisor|team lead)|retail operations|dealer relations|territory management)\b/i,4],
    [3,'Account management',/\b(?:account (?:manager|management)|key accounts? (?:manager|executive))\b/i,3],
    [4,'Sales training',/\b(?:sales (?:trainer|training|coach|enablement)|retail train\w*|product train(?:er|ing)|training (?:officer|specialist|manager|coordinator)|learning (?:and|&) development)\b/i,4]
  ];
  function match(title, summary) {
    const role=title.normalize('NFKC');
    if(/\b(?:insurance claims|software engineer|full[ -]?stack|data (?:scientist|engineer|architect|analyst)|cold caller|appointment setter|recruiter|medical biller|qa engineer|salesforce (?:developer|administrator)|devops|test automation|robotics|industrial automation|accountant|java developer)\b/i.test(role))return null;
    const hits=[];
    for(const [group,label,pattern,weight] of rules){
      const head=pattern.test(role);
      if(head || pattern.test(summary))hits.push({group,label,head,weight});
    }
    const head=hits.filter(x=>x.head);
    // Don't match solely on CRM or workflows in boilerplate.
    if(!head.length && !(hits.some(x=>x.group===1) && hits.length>=2 &&
      /\b(marketing|web|digital|automation|virtual assistant|systems|operations|implementation|designer|builder|specialist)\b/i.test(role)))return null;
    if(head.length && head.every(x=>x.group===3 && x.label==='Account management') &&
      !/\b(sales|crm|merchants|retail|dealer|pipeline|gohighlevel)\b/i.test(role+' '+summary))return null;
    if(head.length===1 && head[0].label==='Automation' && !/marketing|crm|workflow|sales|email|gohighlevel|ghl|lead|funnel|business systems/i.test(role+' '+summary))return null;
    const score=hits.reduce((sum,h)=>sum+h.weight*(h.head?4:1),0) + (hits.some(h=>h.group<=2)?25:0) + (hits.some(h=>h.group===2 && h.label==='Automation')?10:0);
    return {score,hits:hits.sort((a,b)=>Number(b.head)-Number(a.head)||b.weight-a.weight)};
  }
  function prepare(j) {
    const url=validURL(j.source,j.url), title=clean(j.title);
    if(!url || !title || !fresh(j,Date.now()))return null;
    const fit=match(title,clean(j.summary));
    if(!fit)return null;
    const scheduleText=clean([title,j.type].join(' '));
    const part=/\bpart[ -]?time\b/i.test(scheduleText);
    const gig=/\b(?:gig|freelance|project[ -]based|per project|short[ -]term project)\b/i.test(scheduleText);
    const flexible=/\b(?:flexible (?:working )?(?:schedule|hours)|flexitime|set your own hours|choose your (?:own )?hours|fully asynchronous)\b/i.test(scheduleText+' '+clean(j.summary));
    const full=/\bfull[ -]?time\b/i.test(scheduleText);
    return {...j,url,title,...fit,part,gig,flexible,extra:part||gig||(flexible&&!full),summary:undefined};
  }
  function region(area) {
    return /(?:^|[,;/|])\s*(?:worldwide|anywhere(?: in the world)?|philippines|manila|asia(?: only)?|apac|asia pacific|global|remote worldwide)\s*(?:$|[,;/|])/i.test(area);
  }
  const feeds={
    Jobicy: ['https://jobicy.com/api/jobs?count=100&geo=philippines', text=>{
      const {jobs}=JSON.parse(text);
      return jobs.map(j=>({
        title:plain(j.jobTitle),company:plain(j.companyName),area:j.jobGeo, type:j.jobType?.[0],
        url:j.url, posted:published(j.pubDate),expires:published(j.expiryDate),
        summary:plain(j.jobDescription),source:'Jobicy'
      }));
    }],
    'We Work Remotely':['https://weworkremotely.com/remote-jobs.rss',text=>{
      const xml=new DOMParser().parseFromString(text,'application/xml');
      if(!xml.querySelector('rss channel') || xml.querySelector('parsererror'))throw Error('RSS unavailable');
      return Array.from(xml.querySelectorAll('item'),el=>{
        const field=k=>clean(el.querySelector(k)?.textContent);
        const parts=field('title').split(': ');
        return {company:parts.length>1?parts.shift():'',title:parts.join(': '),area:field('region'),
          type:field('type'),posted:published(field('pubDate')),expires:published(field('expires_at')),
          url:field('link'),summary:plain(field('description')),source:'We Work Remotely'};
      }).filter(j=>region(j.area));
    }],
    'Remote OK':['https://remoteok.com/api',text=>JSON.parse(text).slice(1)
      .filter(j=>region(j.location)).map(j=>({
        title:plain(j.position),company:plain(j.company),area:j.location,posted:published(j.date),
        url:j.url,summary:plain(j.description),source:'Remote OK'
      }))]
  };
  // A one-time, hand-selected set of source links. These age out like every other result.
  const selections=[
    ['GoHighLevel Specialist · Funnels, Workflows & Websites','2026-12-24T06:52:25+08:00','gohighlevel-specialist-funnels-workflows-websites-trucking-coaching-1783452','Gig','','Landing pages and marketing automation'],
    ['GoHighLevel & Marketing Virtual Assistant','2026-12-24T06:59:00+08:00','gohighlevel-marketing-virtual-assistant-part-time-long-term-opportunity-1783453','Part time','$9–13 USD/hr','GoHighLevel workflows'],
    ['Client Operations Assistant · GoHighLevel & Agency Operations','2026-12-23T23:23:21+08:00','client-operations-assistant-gohighlevel-agency-operations-1783346','Part time','$12/hr','Client onboarding and reporting'],
    ['Client Success / Account Manager · GoHighLevel','2026-12-23T20:27:34+08:00','client-success-account-manager-gohighlevel-us-website-systems-agency-starting-early-2027-1779651','Part time','$5–7/hr','CRM and follow-up'],
    ['Player Operations Manager · GoHighLevel, Admin & Systems','2026-12-24T08:21:30+08:00','player-operations-manager-gohighlevel-admin-systems-full-time-1597962','Full time','₱28k–35k','Operations and administration']
  ].map(([title,date,slug,type,pay,summary])=>({title,posted:published(date),type,pay,summary,area:'Philippines',
    source:board,url:'https://www.onlinejobs.ph/jobseekers/job/'+slug}));
  function readCopiedHTML(html) {
    const root=fragment(html), jobs=[];
    for(const box of root.querySelectorAll('.jobpost-cat-box, .latest-job-post')){
      const header=box.querySelector('h4')?.cloneNode(true);
      const stamp=box.querySelector('[data-temp-2]')?.getAttribute('data-temp-2');
      const local=box.querySelector('[data-temp]')?.getAttribute('data-temp');
      const posted=stamp ? published(stamp.replace(' ','T')+'Z') : published(local?.replace(' ','T')+'+08:00');
      const href=box.closest('a[href]')?.getAttribute('href')||box.querySelector('a[href*="/jobseekers/job/"]')?.getAttribute('href');
      if(!header || !href || !Number.isFinite(posted))continue;
      const type=clean(header.querySelector('.badge')?.textContent);
      header.querySelectorAll('.badge').forEach(node=>node.remove());
      let url;
      try{url=new URL(href,'https://www.onlinejobs.ph/').href}catch{continue}
      if(!validURL(board,url))continue;
      jobs.push({title:clean(header.textContent),area:'Philippines',url,type,pay:clean(box.querySelector('dd')?.textContent),
        posted,source:board,summary:clean(box.querySelector('.desc')?.textContent)});
    }
    return jobs;
  }
  const presets=['GoHighLevel','Funnel Builder','CRM Automation','Sales Operations','Sales Trainer','Area Sales Manager'];
  const platforms=[
    ["OnlineJobs.ph", "https://www.onlinejobs.ph", 0],
    ["LinkedIn", "https://www.linkedin.com", 0],
    ["JobStreet", "https://ph.jobstreet.com", 0],
    ["Indeed Philippines", "https://ph.indeed.com", 0],
    ["Glassdoor", "https://www.glassdoor.com", 0],
    ["Kalibrr", "https://www.kalibrr.com", 0],
    ["Bossjob", "https://bossjob.ph", 0],
    ["PhilJobNet", "https://philjobnet.gov.ph", 0],
    ["VirtualStaff.ph", "https://www.virtualstaff.ph", 1],
    ["Raket.ph", "https://www.raket.ph", 1],
    ["JobsHub", "https://jobshub.ph", 1],
    ["TaskBrite", "https://taskbrite.ph/jobs", 1],
    ["Virtual Staffer PH", "https://www.virtualstaffer.ph", 1],
    ["HanapHub", "https://hanaphub.com", 1],
    ["Tejva", "https://tejva.com/ph/", 1],
    ["Work From Anywhere", "https://www.workfromanywhere.co/remote-jobs/for/philippines/", 1],
    ["Upwork", "https://www.upwork.com", 2],
    ["Contra", "https://contra.com", 2],
    ["Fiverr", "https://www.fiverr.com", 2],
    ["Freelancer", "https://www.freelancer.com", 2],
    ["PeoplePerHour", "https://www.peopleperhour.com", 2],
    ["Guru", "https://www.guru.com", 2],
    ["Truelancer", "https://www.truelancer.com", 2],
    ["Twine", "https://www.twine.net", 2],
    ["Hubstaff Talent", "https://talent.hubstaff.com", 2],
    ["Jobicy", "https://jobicy.com", 3],
    ["We Work Remotely", "https://weworkremotely.com", 3],
    ["Remote OK", "https://remoteok.com", 3],
    ["Remotive", "https://remotive.com", 3],
    ["Working Nomads", "https://www.workingnomads.com", 3],
    ["Himalayas", "https://himalayas.app", 3],
    ["DailyRemote", "https://dailyremote.com", 3],
    ["Remote Rocketship", "https://www.remoterocketship.com", 3],
    ["Jobgether", "https://jobgether.com", 3],
    ["Wellfound", "https://wellfound.com", 3],
  ];
  const families=['Philippine opportunities','Filipino talent','Freelance marketplaces','Remote job boards'];
  function nativeSearch(name,word){
    const query=(url,params)=>url+'?'+new URLSearchParams(params);
    const slug=word.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    switch(name){
      case board:return $('olj').href;
      case 'LinkedIn':return $('linkedin').href;
      case 'JobStreet':return slug && query('https://ph.jobstreet.com/'+slug+'-jobs',{daterange:1,sortmode:'ListedDate',workarrangement:2});
      case 'Indeed Philippines':return query('https://ph.indeed.com/jobs',{q:word,l:'Remote',fromage:1,sort:'date'});
      case 'Glassdoor':return slug && query('https://www.glassdoor.com/Job/philippines-'+slug+'-jobs-SRCH_IL.0,11_IN204_KO12,'+(12+slug.length)+'.htm',{fromAge:1});
      case 'Upwork':return query('https://www.upwork.com/nx/search/jobs/',{q:word,sort:'recency'});
      case 'We Work Remotely':return query('https://weworkremotely.com/remote-jobs/search',{term:word});
      case 'Freelancer':return query('https://www.freelancer.com/jobs/',{keyword:word});
      case 'Remotive':return query('https://remotive.com/remote-jobs/search',{search:word});
      case 'PeoplePerHour':return query('https://www.peopleperhour.com/freelance-jobs',{keywords:word});
      case 'Jobicy':return query('https://jobicy.com/jobs/',{s:word});
      default:return '';
    }
  }
  function boardLink(text,href,description) {
    const a=element('a','',text);
    a.href=href;
    a.target='_blank';
    a.rel='noopener noreferrer';
    a.setAttribute('aria-label',description+' (opens in new tab)');
    a.insertAdjacentHTML('beforeend',arrow);
    return a;
  }
  function drawBoards(){
    const keyword=clean($('role').value)||'GoHighLevel';
    const nameFilter=clean($('platform').value).toLowerCase();
    const family=$('family').value;
    const found=platforms.filter(([name,url,group])=>(family==='all'||group===Number(family))&&
      (name+' '+new URL(url).hostname).toLowerCase().includes(nameFilter));
    $('summary').textContent=found.length+' of '+platforms.length+' platforms';
    const view=$('directory');
    view.replaceChildren();
    if(!found.length)view.append(element('p','empty','No sites match. Clear the site name or choose another category.'));
    families.forEach((label,i)=>{
      const group=found.filter(item=>item[2]===i);
      if(!group.length)return;
      const section=element('section','family');
      section.append(element('h3','',label));
      const grid=element('div','sites');
      for(const [name,url] of group){
        const site=element('div','site');
        const host=new URL(url).hostname.replace(/^www[.]/,'');
        const title=boardLink(name,url,'Open '+name);
        title.className='site-title';
        site.append(title,element('small','',host));
        const row=element('div','actions');
        const native=nativeSearch(name,keyword);
        if(native)row.append(boardLink('Search',native,'Search '+name+' for '+keyword));
        else row.append(boardLink('Visit site',url,'Browse '+name));
        const q='site:'+host+' "'+keyword+'" remote jobs'+(i>=2?' Philippines OR worldwide':'');
        row.append(boardLink('Google · 24h','https://www.google.com/search?'+new URLSearchParams({q,tbs:'qdr:d'}),'Search Google for '+keyword+' on '+name+' in the past day'));
        site.append(row);
        grid.append(site);
      }
      section.append(grid);
      view.append(section);
    });
  }
  function selectView(local){
    $('remote').hidden=local;
    $('ph').hidden=!local;
    for(const id of ['local-view','results']){
      const active=(id==='local-view')===local;
      $(id).setAttribute('aria-selected',String(active));
      $(id).tabIndex=active?0:-1;
    }
    if(local){showLocal();fetchLocal()}
  }
  let root,scope=0,loading=false, timer;
  const sources=new Map([[board,selections.map(prepare).filter(Boolean)]]);
  const states=new Map();
  const $=id=>root.getElementById(id);
  const dt=(time,format)=>new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',...format}).format(time);
  const clock=time=>dt(time,{hour:'numeric',minute:'2-digit'});
  const dateTime=time=>dt(time,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' PHT';
  const ageLabel=ms=>ms<HOUR?ms<60000?'Just now':Math.floor(ms/60000)+'m ago':Math.floor(ms/HOUR)+'h ago';
  const icon=(paths,size=17)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';
  const arrow=icon('<path d="M6 18 18 6M6 6h12v12"/>');
  const lens=icon('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',18);
  const timeIcon=icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',15);
  function element(tag,cls,text) {
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text)el.textContent=text;
    return el;
  }
  // On-site and field search. Do not infer city from the street address or employer headquarters.
  const localRoles=[
    ['Sales',/\b(sales|selling|key accounts?|account executive|business development|territory (?:executive|officer)|trade marketing)\b/i,['Sales Representative','Field Sales Executive','Territory Sales Officer','Key Account Executive','Sales Operations Officer','Business Development Officer']],
    ['People management',/\b(team (?:leader|lead|manager|supervisor|coach)|people (?:manager|management)|store manager|branch manager|operations (?:manager|supervisor)|area (?:sales )?manager|cluster manager|department manager)\b/i,['Team Leader','Team Manager','People Manager','Operations Supervisor','Branch Manager']],
    ['Dealer management',/\b(dealers?|dealerships?|distributors?|distributorship|channel (?:sales|development|manager|management|account)|distribution (?:sales|manager|supervisor)|trade development)\b/i,['Dealer Development Officer','Dealer Manager','Dealer Relations Officer','Channel Sales Manager','Distributor Sales Supervisor','Dealer Coordinator']],
    ['Product training',/\b(?:product|brand|retail|technical|merchandising|store) (?:trainer|training|educator|coach)\b/i,['Product Trainer','Product Training Officer','Product Training Specialist','Retail Trainer','Brand Trainer']],
    ['Sales training',/\b(?:sales (?:trainer|training|coach|enablement)|training (?:officer|specialist|manager|supervisor|coordinator)|learning (?:and|&) development|field trainer)\b/i,['Sales Trainer','Sales Training Officer','Field Trainer','Sales Training Manager','Sales Enablement Specialist']],
    ['Supervisory',/\b(?:supervisors?|supervisory|team lead(?:er)?|officer[ -]in[ -]charge|section head|store head|area coordinator)\b/i,['Sales Supervisor','Area Supervisor','Retail Supervisor','Territory Sales Supervisor','Store Supervisor','Field Supervisor']],
    ['Managerial',/\b(?:managers?|managerial|area head|branch head|regional head|head of sales|sales director|general manager)\b/i,['Area Sales Manager','Regional Sales Manager','Territory Manager','Cluster Manager','District Sales Manager','Retail Manager','Store Manager','Operations Manager']]
  ];
  const places=[
    // Key, display name, board location, matching pattern and search variants for broader territories.
    ['ncr','Metro Manila','Metro Manila',/\b(?:metro manila|ncr|national capital region|manila|makati|quezon city|pasay|taguig|pasig|marikina|mandaluyong|caloocan|muntinlupa|paranaque|malabon|navotas|valenzuela|las pinas|pateros|alabang|bgc|ortigas)\b|^san juan(?: city)?$/i],
    ['gma','Greater Manila Area (GMA)','Greater Manila Area',/\b(?:greater manila area|gma|mega manila)\b/i,['Metro Manila','Bulacan','Cavite','Laguna','Rizal']],
    ['sgma','South Greater Manila Area (SGMA)','South Greater Manila Area',/\b(?:sgma|south(?:ern)? (?:greater |metro )?manila|south gma|gma south|las pinas|muntinlupa|alabang|paranaque|taguig|pasay)\b/i,['Metro Manila','Cavite','Laguna']],
    ['south','South Luzon','South Luzon',/\b(?:south(?:ern)? luzon|calabarzon|region iv-a|bicol|region v|camarines (?:sur|norte)|albay|sorsogon|catanduanes|masbate|legazpi|lucena|lipa|batangas|tayabas|naga city, camarines sur)\b/i,['CALABARZON','Bicol Region','Cavite','Laguna','Batangas','Rizal','Quezon Province']],
    ['bulacan','Bulacan','Bulacan',/\b(?:bulacan|malolos|meycauayan|san jose del monte|marilao|bocaue|balagtas|plaridel)\b/i],
    ['cavite','Cavite','Cavite',/\b(?:cavite|imus|bacoor|dasmarinas|trece martires|general trias|tagaytay|rosario, cavite|silang)\b/i],
    ['laguna','Laguna','Laguna',/\b(?:laguna|calamba|binan|cabuyao|los banos|san pablo city|santa rosa city|sta\.? rosa city)\b/i],
    ['rizal','Rizal','Rizal',/\b(?:rizal|antipolo|cainta|taytay|angono|binangonan)\b/i],
    ['batangas','Batangas','Batangas',/\b(?:batangas|lipa|tanauan city|sto\.? tomas, batangas)\b/i],
    ['quezon','Quezon Province','Quezon Province',/\b(?:quezon province|lucena|tayabas|candelaria, quezon|quezon, calabarzon)\b/i],
    ['caraga','Caraga','Caraga',/\b(?:caraga|region xiii|agusan del (?:norte|sur)|surigao|tandag|bislig|cabadbaran|dinagat)\b/i],
    ['ads','Agusan del Sur','Agusan del Sur',/\bagusan del sur\b/i,['Prosperidad, Agusan del Sur','San Francisco, Agusan del Sur','Bayugan City, Agusan del Sur','Agusan del Sur','Bunawan, Agusan del Sur','Trento, Agusan del Sur']],
    ['patin','Patin-ay','Patin-ay, Prosperidad',/\bpatin[ -]?ay\b/i,['Prosperidad, Agusan del Sur','San Francisco, Agusan del Sur','Bayugan City, Agusan del Sur','Agusan del Sur']],
    ['butuan','Butuan','Butuan City, Agusan del Norte',/\bbutuan\b/i],
    ['bayugan','Bayugan','Bayugan City, Agusan del Sur',/\bbayugan\b/i],
    ['prosperidad','Prosperidad','Prosperidad, Agusan del Sur',/\bprosperidad\b/i],
    ['francisco','San Francisco','San Francisco, Agusan del Sur',/\bsan francisco\b.*\b(?:agusan del sur|caraga|region xiii)\b/i],
    ['bunawan','Bunawan','Bunawan, Agusan del Sur',/\bbunawan\b.*\b(?:agusan del sur|caraga|region xiii)\b/i],
    ['trento','Trento','Trento, Agusan del Sur',/\btrento\b/i],
    ['tagum','Tagum','Tagum City, Davao del Norte',/\btagum\b/i],
    ['davao','Davao City','Davao City, Davao del Sur',/^(?:city of )?davao(?: city)?(?:,|$)|\bdavao city\b/i]
  ];
  const employers=new Map([
    ['SEEK','SEEK'],['FredleyGroupOfCompanies','Fredley Group'],['Avaloq','Avaloq'],['LendiGroup','Lendi Group'],['HMGroup','H&M Group'],['IkanoRetail','Ikano Retail'],['DeliveryHero','Delivery Hero'],
    ['PilmicoFoodsCorporation','Pilmico Foods'],['SyngentaGroup','Syngenta'],
    ['MuchProsperityTradingInternationalInc','Much Prosperity Trading'],['AccorHotel','Accor'],
    ['Sutherland','Sutherland'],['BoschGroup','Bosch']
  ]);
  const fieldSources=new Map();
  let localBusy=false,localAttempt=0,localTimer,localRole=-1;
  function territory(city,region,address=''){
    const town=clean(city).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const area=[town,clean(region)].filter(Boolean).join(', ');
    const found=new Set(places.filter(p=>p[3].test(area)).map(p=>p[0]));
    if(/\b(?:san francisco|bunawan)\b/i.test(town)&&!found.has('francisco')&&!found.has('bunawan')&&!/davao city/i.test(town))return new Set();
    if(['ncr','sgma','bulacan','cavite','laguna','rizal'].some(k=>found.has(k)))found.add('gma');
    if(['cavite','laguna'].some(k=>found.has(k)))found.add('sgma');
    if(['batangas','cavite','laguna','rizal','quezon'].some(k=>found.has(k)))found.add('south');
    if(found.has('prosperidad') && /\bpatin[ -]?ay\b/i.test(address))found.add('patin');
    if(found.has('patin'))found.add('prosperidad');
    if(['bayugan','prosperidad','francisco','bunawan','trento'].some(k=>found.has(k)))found.add('ads');
    if(found.has('ads')||found.has('butuan'))found.add('caraga');
    if(['caraga','tagum','davao'].some(k=>found.has(k)))found.add('east');
    return found;
  }
  const titles=localRoles.flatMap(([label,,names],i)=>names.map(name=>({name:name.toLowerCase(),i})));
  function skills(title){
    const normalized=clean(title.toLowerCase().replace(/[^a-z0-9]+/g,' '));
    const exact=titles.filter(t=>(' '+normalized+' ').includes(' '+t.name+' '));
    const hits=[];
    localRoles.forEach(([label,re],i)=>{
      if(exact.some(t=>t.i===i)||re.test(normalized))hits.push({label,group:i+5});
    });
    if(!hits.length||/\b(finance|accounting|legal|engineering|software|construction|medical|nursing|audit|maintenance|database|tax|payroll|laboratory|culinary|chef|procurement|quality assurance|fraud|data analyst|accounts payable|driver training|driver operations|compliance|talent sourcing|cutover|data services|project manager|accounts receivable)\b/i.test(title))return;
    if(!exact.length&&!hits.some(h=>h.group<10)&&!/\b(store|branch|operations|retail|district|area|territory|cluster|regional|outlet|customer|service|account|training|trade|marketing|field|department|distribution|team)\b/i.test(title))return;
    return hits;
  }
  function localJob(item,company){
    const loc=item.location||{}, title=clean(item.name), posted=published(item.releasedDate);
    if(loc.country?.toLowerCase()!=='ph'||loc.remote!==false||loc.hybrid!==false||!fresh({posted},Date.now()))return;
    if(item.visibility!=='PUBLIC'||!/^\d+$/.test(item.id)||!employers.has(company)||/\b(?:remote|hybrid|wfh|work from home|home.based)\b/i.test(title))return;
    const areas=territory(loc.city,loc.region,loc.address);
    if(!areas.size)return;
    const hits=skills(title);if(!hits)return;
    const field=/\b(?:field|territory|territorial|roving|route sales|outside sales|area sales|district sales)\b/i.test(title);
    return {source:'SmartRecruiters',company:clean(item.company?.name)||employers.get(company),title,posted,areas,field,
      url:'https://jobs.smartrecruiters.com/'+company+'/'+item.id,area:clean(loc.city)||clean(loc.region),
      type:[field?'Field role':'On-site',item.typeOfEmployment?.label].filter(Boolean).join(' · '),hits};
  }
  let leads=[],boardState='Waiting';
  function cached(){
    try{
      const d=JSON.parse(localStorage.getItem('foa-local-search-v4'));
      if(!d||Date.now()-d.time>HOUR)return;
      for(const [id,jobs] of d.rows)if(employers.has(id))fieldSources.set(id,{time:d.time,jobs:jobs.filter(j=>fresh(j,Date.now())&&j.url.startsWith('https://jobs.smartrecruiters.com/'+id+'/')).map(j=>({...j,areas:new Set(j.areas)}))});
      leads=d.leads.filter(j=>fresh(j,Date.now())&&/^https:\/\/devglobaljobs\.com\/jobs\/detail\/\d+$/.test(j.url)).map(j=>({...j,areas:new Set(j.areas)}));
    }catch{}
  }
  async function boardScan(){
    const found=new Map(),now=Date.now();
    boardState='Checking';
    try{
      for(let offset=0;offset<1000;offset+=100){
        const response=await fetch('https://devglobaljobs.com/api/v1/jobs?limit=100&country=ph&offset='+offset,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)});
        if(!response.ok)throw Error();
        const {jobs,meta}=await response.json();
        for(const row of jobs){
          const title=clean(row.title),posted=published(row.postedAt),area=clean(row.location),company=clean(row.organization),url=row.url;
          if(row.country!=='PH'||row.category==='remote'||!fresh({posted},now)||Date.parse(row.closingDate)<=now||!/^(https:\/\/devglobaljobs\.com\/jobs\/detail\/\d+)$/.test(url))continue;
          if(/remote|hybrid|work from home|\bwfh\b/i.test(title+' '+area+' '+row.descriptionExcerpt))continue;
          // Prefer the original employer feed over syndications with newer timestamps.
          if(/^(seek|anaplan|ikano.retail|sutherland|delivery hero|bosch|pilmico|h&m group|accorhotel|syngenta|fredley)/i.test(company))continue;
          const areas=territory(area,''),hits=skills(title);
          if(!areas.size||!hits)continue;
          found.set((title+company+area).toLowerCase(),{title,company,area,areas,hits,posted,url,source:'Dev Global Jobs',type:row.jobType||'',field:/field|territory|roving/i.test(title)});
        }
        if(found.size){leads=[...found.values()];showLocal()}
        if(!meta.hasMore||!jobs.length||jobs.every(j=>published(j.postedAt)<now-48*HOUR))break;
      }
      leads=[...found.values()];boardState='Checked';
    }catch(err){console.warn(String(err));boardState='Unavailable';if(found.size)leads=[...found.values()]}
  }
  function showLocal(){
    clearTimeout(localTimer);
    const now=Date.now(),hours=Number($('ph-age').value),location=$('ph-area').value,mode=$('ph-mode').value;
    const unique=new Map(),outside=new Map();
    let next=Infinity,good=0,errors=0;
    for(const feed of fieldSources.values()){
      if(feed.error)errors++;
      else if(feed.time)good++;
      for(const j of feed.jobs){
        if(!fresh(j,now,hours))continue;
        next=Math.min(next,j.posted+hours*HOUR+1);

        if(mode!=='both'&&j.field!==(mode==='field'))continue;
        if(localRole>=0&&!j.hits.some(h=>h.group===localRole+5))continue;
        (location==='all'||j.areas.has(location)?unique:outside).set(j.url,j);
      }
    }
    const priority=j=>j.areas.has(location)?0:j.areas.has('ads')?1:j.areas.has('caraga')?2:j.areas.has('east')?3:4;
    const rank=(a,b)=>priority(a)-priority(b)||b.posted-a.posted;
    const others=[...outside.values()].sort(rank);
    $('other-block').hidden=!others.length;
    $('other-count').textContent='Other preferred areas · '+others.length;
    $('other-list').replaceChildren(...others.map(j=>jobCard(j,now,'ph-age')));
    const candidates=leads.filter(j=>fresh(j,now,hours)&&(localRole<0||j.hits.some(h=>h.group===localRole+5))&&(mode==='both'||(mode==='field'&&j.field))).sort(rank);
    for(const j of candidates)next=Math.min(next,j.posted+hours*HOUR+1);
    $('lead-state').textContent=boardState+' · '+candidates.length+' leads across preferred areas';
    $('lead-list').replaceChildren(...candidates.map(j=>{
      const card=jobCard(j,now,'ph-age');
      card.querySelector('time').prepend('Board listing · ');
      return card;
    }));
    $('scan-label').textContent=(localBusy?'Searching':'Auto-search')+' · '+titles.length+' titles · '+(unique.size+outside.size)+' matches · '+candidates.length+' board leads';
    const shortcut=document.getElementById('open-auto');
    if(shortcut)shortcut.textContent='Job Hunt · '+$('scan-label').textContent+' ↗';
    const badge=document.querySelector('#nav .hunt-link span');
    if(badge)badge.textContent=localBusy?'…':String(unique.size+outside.size);
    const jobs=[...unique.values()].sort((a,b)=>b.posted-a.posted);
    $('ph-count').textContent=jobs.length+' local '+(jobs.length===1?'opening':'openings');
    $('ph-state').textContent=localBusy&&good+errors<employers.size?'Checking employer feeds…':good+' of '+employers.size+' feeds checked'+(errors?' · '+errors+' unavailable. Previous matches may be cached.':'')+' · '+clock(localAttempt)+' PHT';
    const list=$('ph-list'),focused=list.contains(root.activeElement)?root.activeElement?.href:null;
    list.replaceChildren(...jobs.map(j=>jobCard(j,now,'ph-age')));
    if(focused)Array.from(list.querySelectorAll('a')).find(a=>a.href===focused)?.focus({preventScroll:true});
    if(!jobs.length)list.append(element('p','ph-empty',localBusy&&good+errors<employers.size?'Checking new postings…':!good?'Employer feeds unavailable. Try the searches below.':'No fresh matches from the checked employers for these filters. Try the job boards below.'));
    if(next<Infinity)localTimer=setTimeout(showLocal,Math.max(1,Math.min(60000,next-now)));
  }
  async function fetchLocal(manual=false){
    if(localBusy||Date.now()-localAttempt<(manual?30000:HOUR))return;
    if(!localAttempt)cached();
    localBusy=true;
    localAttempt=Date.now();
    $('ph-refresh').disabled=true;
    showLocal();
    const since=new Date(localAttempt-48*HOUR-60000).toISOString();
    const queue=[...employers.keys()];
    const boardTask=boardScan().then(showLocal);
    async function worker(){
      while(queue.length){
        const company=queue.shift();
        const signal=new AbortController(),timeout=setTimeout(()=>signal.abort(),12000);
        try{
          const matches=[];
          for(let offset=0;;offset+=100){
          const query=new URLSearchParams({country:'ph',limit:'100',releasedAfter:since,offset});
          const r=await fetch('https://api.smartrecruiters.com/v1/companies/'+company+'/postings?'+query,
            {credentials:'omit',referrerPolicy:'no-referrer',signal:signal.signal});
          if(!r.ok)throw Error('Source unavailable');
          const data=await r.json();
          if(!Array.isArray(data.content))throw Error('No feed');
          matches.push(...data.content.map(j=>localJob(j,company)).filter(Boolean));
          if(!data.content.length||!(offset+data.content.length<data.totalFound)||offset>=900)break;
          }
          fieldSources.set(company,{time:Date.now(),jobs:matches});
          if(matches.length)showLocal();
        }catch{fieldSources.set(company,{error:true,jobs:fieldSources.get(company)?.jobs||[]})}
        finally{clearTimeout(timeout)}
      }
    }
    await Promise.all([worker(),worker(),worker()]);
    showLocal();
    await boardTask;
    try{localStorage.setItem('foa-local-search-v4',JSON.stringify({time:localAttempt,rows:[...fieldSources].filter(([,v])=>!v.error).map(([id,v])=>[id,v.jobs]),leads:boardState==='Checked'?leads:[]},(k,v)=>v instanceof Set?[...v]:v))}catch{}
    localBusy=false;
    $('ph-refresh').disabled=false;
    showLocal();
  }
  function areaChoices(){
    const key=$('ph-area').value, place=places.find(p=>p[0]===key);
    const choices=key==='all'?places.map(p=>p[2]):key==='east'?places.slice(10).map(p=>p[2]):place[4]||[place[2]];
    const choice=$('ph-target'),previous=choice.value;
    $('ph-locality').hidden=key!=='patin'&&key!=='ads';
    $('ph-locality').textContent=key==='patin'?'Exact Patin-ay listings only. Job boards start with Prosperidad because many employers list the municipality. Select Agusan del Sur to see more local matches.':'Agusan del Sur includes Prosperidad, Patin-ay, San Francisco, Bayugan, Bunawan and Trento. Compare travel requirements before applying.';
    choice.replaceChildren(...choices.map(s=>new Option(s,s)));
    if(choices.includes(previous)&&key!=='patin'&&key!=='ads')choice.value=previous;
    choice.disabled=choices.length===1;
  }
  function titleChoices(){
    const select=$('ph-title');
    select.replaceChildren();
    localRoles.forEach(([name,,titles],i)=>{
      if(localRole!==-1 && localRole!==i)return;
      const group=element('optgroup');group.label=name;
      titles.forEach(t=>group.append(new Option(t,t)));
      select.append(group);
    });
    if(localRole===-1)select.value='Area Sales Manager';
  }
  function localLinks(){
    const target=$('ph-target').value,mode=$('ph-mode').value,age=$('ph-age').value;
    const role=$('ph-title').value;
    const q=mode==='field'&&!/\bfield\b/i.test(role)?'Field '+role:role;
    const slug=q.toLowerCase().replace(/[^a-z0-9]+/g,'-');
    const jsPlace=({'Patin-ay, Prosperidad':'Prosperidad, Agusan del Sur','Agusan del Sur':'Agusan del Sur, Caraga','CALABARZON':'Calabarzon & Mimaropa','Bicol Region':'Bicol Region','Quezon Province':'Quezon, Calabarzon',
      'Greater Manila Area':'Metro Manila','South Greater Manila Area':'Metro Manila','South Luzon':'Calabarzon & Mimaropa'})[target]||target;
    const url=(base,params)=>base+'?'+new URLSearchParams(params);
    const location=target+', Philippines';
    const sites=[
      ['JobStreet',url('https://ph.jobstreet.com/'+slug+'-jobs/in-'+encodeURIComponent(jsPlace.replaceAll(' ','-')),{daterange:1,sortmode:'ListedDate',workarrangement:1})],
      ['Indeed PH',url('https://ph.indeed.com/jobs',{q:q+' -remote -hybrid -"work from home"',l:target,fromage:1,sort:'date'})],
      ['LinkedIn',url('https://www.linkedin.com/jobs/search/',{keywords:q,location,f_WT:'1',f_TPR:'r'+Number(age)*3600,sortBy:'DD'})]
    ];
    const searchArea=$('ph-area').value==='patin'&&target.startsWith('Prosperidad')?'("Patin-ay" OR "Patin Ay" OR Prosperidad)':'"'+target+'"';
    const keywords='"'+role+'" '+searchArea+' Philippines '+(mode==='field'?'field':mode==='site'?'onsite':'(onsite OR "field sales" OR "on-site")')+' -remote -hybrid';
    const google=domain=>url('https://www.google.com/search',{q:(domain?'site:'+domain+' ':'')+keywords+' jobs',tbs:'qdr:d'});
    const links=$('ph-searches');
    links.replaceChildren(...sites.map(([name,href])=>boardLink(name,href,'Search '+name+' for '+q+' in '+target)));
    links.append(boardLink('Google · 24h',google(''),'Search recent pages for '+q+' in '+target));
    const others=$('ph-more');
    others.replaceChildren(...platforms.filter(([name])=>['Kalibrr','Bossjob','Glassdoor','PhilJobNet'].includes(name))
      .map(([name,href])=>boardLink(name,google(new URL(href).hostname),'Find '+q+' on '+name+' via Google')));
    $('ph-preview').textContent=q+' · '+target;
  }
  function comparePay(){
    const hourly=$('pay-unit').value==='hour';
    $('pay-hours-label').hidden=!hourly;
    $('pay-rate-label').textContent=hourly?'Remote rate (₱/hour)':'Remote pay (₱/month)';
    const result=$('pay-result'),goal=$('pay-goal'),base=$('pay-base'),hours=$('pay-hours'),rate=$('pay-rate');
    const required=hourly?[goal,base,hours]:[goal,base];
    const amount=v=>'₱'+v.toLocaleString('en-PH',{maximumFractionDigits:2});
    if([...required,rate].some(el=>!el.validity.valid)){
      result.textContent='Check the amounts and hours. Use whole pesos for the goal and a positive number of weekly hours.';return;
    }
    if(required.some(el=>el.value==='')){
      result.textContent='Enter your goal, local salary and, for hourly jobs, paid hours to calculate the minimum remote pay.';return;
    }
    // Integer centavos, hundredths of an hour and a strict greater-than target.
    const gap=Math.round(goal.valueAsNumber*100)-Math.round(base.valueAsNumber*100);
    const units=hourly?Math.round(hours.valueAsNumber*100)*52:1200;
    const minimum=gap<0?0:Math.floor(gap*12/units)+1;
    const note=gap<0?'Local base pay alone exceeds the goal.':
      'To exceed your goal, aim for at least '+amount(minimum)+(hourly?' per paid hour':' per month')+' in remote pay, rounded up to whole pesos.';
    if(rate.value===''){result.textContent=note;return}
    const extra=Math.round(rate.valueAsNumber*100)*units/1200;
    const total=base.valueAsNumber+extra/100;
    const difference=Math.round(extra-gap)/100;
    result.textContent=amount(total)+' estimated gross per month. '+(difference===0?'Exactly at your goal. ':amount(Math.abs(difference))+(difference>0?' above your goal. ':' below your goal. '))+note;
  }
  function initLocal(){
    const area=$('ph-area');
    for(const [label,items] of [['Luzon',places.slice(0,10)],['Eastern Mindanao',[['east','All listed Mindanao areas'],...places.slice(10)]]]){
      const group=element('optgroup');group.label=label;
      for(const [key,name,location] of items)group.append(new Option(location?.includes(',')?location:name,key));
      area.append(group);
    }
    ['All roles',...localRoles.map(r=>r[0])].forEach((name,i)=>{
      const b=element('button','',name);
      b.setAttribute('aria-pressed',String(i===0));
      b.onclick=()=>{
        localRole=i-1;
        for(const item of $('ph-groups').children)item.setAttribute('aria-pressed',String(b===item));
        titleChoices();localLinks();showLocal();
      };
      $('ph-groups').append(b);
    });
    const areaParam=new URLSearchParams(location.search).get('area');
    if([...area.options].some(o=>o.value===areaParam))area.value=areaParam;
    area.onchange=()=>{areaChoices();localLinks();showLocal()};
    $('ph-mode').onchange=$('ph-age').onchange=()=>{localLinks();showLocal()};
    $('ph-title').onchange=$('ph-target').onchange=localLinks;
    $('ph-refresh').onclick=()=>{
      if(Date.now()-localAttempt<30000){$('ph-state').textContent='Recently checked. Refresh is available every 30 seconds.';return}
      fetchLocal(true);
    };
    $('ph-employers').textContent=[...employers.values()].join(' · ');
    areaChoices();titleChoices();localLinks();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden && $('ph').getClientRects().length){showLocal();fetchLocal()}});
    window.addEventListener('pageshow',()=>{if(localAttempt)showLocal()});
    setInterval(()=>{if(!document.hidden&&$('ph').getClientRects().length)fetchLocal()},HOUR);
  }
  function init(host) {
    root=host.attachShadow({mode:'open'});
    root.innerHTML=`
      <link rel="stylesheet" href="jobs/jobs.css?v=5">
      <header>
        <div>
          <div class="kicker">FORGE ONE AI <b>/</b> CAREERS</div>
          <h1>Job Hunt<span>.</span></h1>
          <p>Remote, on-site &amp; field roles · Last 48 hours</p>
        </div>
        <img src="jobs/scope.svg" alt="" width="256" height="144">
      </header>
      <div id="views" role="tablist" aria-label="Job Hunt">
        <button role="tab" id="local-view" aria-controls="ph">On-site / Office / Field</button>
        <button role="tab" id="results" aria-controls="remote">Remote / Freelancing</button>
      </div>
      <details id="pay" class="panel">
        <summary>Compare local and remote pay <span>PHP · Gross monthly income</span></summary>
        <p>Use guaranteed base pay and paid hours. Leave out uncertain commissions, bonuses and unpaid hours.</p>
        <div class="fields">
          <label>Monthly goal (₱)<input id="pay-goal" type="number" min="1" max="100000000" step="1" inputmode="numeric" autocomplete="off" placeholder="Set a target"></label>
          <label>Local pay (₱/month)<input id="pay-base" type="number" min="0" max="100000000" step="0.01" inputmode="decimal" autocomplete="off" placeholder="Base salary"></label>
          <label>Remote pay basis<select id="pay-unit"><option value="hour">Hourly</option><option value="month">Monthly</option></select></label>
          <label id="pay-hours-label">Remote paid hours/week<input id="pay-hours" type="number" min="0.01" max="168" step="0.01" inputmode="decimal" autocomplete="off" placeholder="Hours available"></label>
          <label><span id="pay-rate-label">Remote rate (₱/hour)</span><input id="pay-rate" type="number" min="0" max="100000000" step="0.01" inputmode="decimal" autocomplete="off" placeholder="Optional offer"></label>
        </div>
        <output id="pay-result" aria-live="polite"></output>
        <p class="hint">Hourly estimates use 52 paid weeks divided by 12 months, before taxes, fees and expenses. Values stay in this tab and clear on reload.</p>
      </details>
      <div id="matches">
      <div id="remote" role="tabpanel" aria-labelledby="results">
      <button id="jump">Search OnlineJobs.ph &amp; LinkedIn ↓</button>
      <div class="columns">
        <section aria-label="Matched openings">
          <div class="tools">
            <label class="search">${lens}<input id="query" type="search" aria-label="Filter matches" placeholder="Filter by title, company or skill"></label>
            <select id="window" aria-label="Posting age"><option value="48">Last 48 hours</option><option value="24">Last 24 hours</option><option value="12">Last 12 hours</option><option value="6">Last 6 hours</option></select>
          </div>
          <div id="categories" role="group" aria-label="Skill filter"></div>
          <div id="schedule-row"><label for="schedule">Remote schedule</label>
          <select id="schedule"><option value="all">All schedules</option><option value="extra">Part-time, gigs or flexible</option><option value="part">Part-time</option><option value="gig">Gigs &amp; freelance</option><option value="flexible">Flexible hours</option></select></div>
          <p id="schedule-note" class="hint" hidden>Check required shift hours, weekly workload and meeting times. A part-time role may still require a fixed shift.</p>
          <div class="bar">
            <h2 id="count" aria-live="polite"></h2>
            <select id="order" aria-label="Sort matches"><option value="fit">Best match</option><option value="date">Newest first</option></select>
          </div>
          <div id="list"></div>
          <p class="note">Times shown in Manila time. Matches use job titles and descriptions. Check eligibility and availability on the original listing.</p>
        </section>
        <div class="side">
          <section class="panel">
            <h2>Search job boards</h2>
            <p>Open a keyword search in a new tab.</p>
            <label for="keyword">Role or skill</label>
            <input type="search" id="keyword" value="GoHighLevel" maxlength="90" autocomplete="off">
            <div id="presets"></div>
            <a id="olj" target="_blank" rel="noopener noreferrer">OnlineJobs.ph ${arrow}</a>
            <a id="linkedin" target="_blank" rel="noopener noreferrer">LinkedIn <small>Remote · PH · 24h</small> ${arrow}</a>
            <p class="hint">OnlineJobs.ph can show older posts. Paste results below to apply the time and skill filters.</p>
            <details id="import">
              <summary>Filter copied OnlineJobs.ph results</summary>
              <p>On the search page, select full job cards and copy. Paste here from a desktop browser. Only cards with a link and exact posting time can be checked.</p>
              <textarea id="paste" rows="2" aria-label="Paste copied OnlineJobs.ph results" placeholder="Paste here with ⌘V or Ctrl+V"></textarea>
              <p id="message" role="status">Processed in this tab only. Reloading clears pasted results.</p>
            </details>
          </section>
          <section class="panel">
            <div class="bar"><h2>Remote feeds</h2><button id="refresh" aria-label="Refresh remote feeds">${icon('<path d="M3 11a9 9 0 0 1 16-5l2 3M21 3v6h-6M21 13a9 9 0 0 1-16 5l-2-3M3 21v-6h6"/>')}</button></div>
            <div id="health" role="status"></div>
            <p class="hint">Times show the last successful check. Refresh checks these three feeds only. OnlineJobs.ph picks expire after 48 hours.</p>
          </section>
          <details class="panel">
            <summary>How matching works</summary>
            <p>GHL, funnels, landing pages and CRM workflows rank highest. Sales operations, account management and training follow. A tool mentioned in passing is usually insufficient.</p>
            <p>Only dated posts up to 48 hours old appear here. The clock starts at the board’s publication time, which can differ from an employer’s original post. External searches follow each board’s filters.</p>
          </details>
        </div>
      </div>
      </div>
      <section id="ph" class="panel" role="tabpanel" aria-labelledby="local-view">
        <div class="bar">
          <div>
            <div class="kicker">PHILIPPINES <b>/</b> LOCAL JOBS</div>
            <h2 id="ph-heading">On-site / Office / Field</h2>
          </div>
          <button id="ph-refresh" aria-label="Refresh employer feeds">${icon('<path d="M3 11a9 9 0 0 1 16-5l2 3M21 3v6h-6M21 13a9 9 0 0 1-16 5l-2-3M3 21v-6h6"/>')} Refresh</button>
        </div>
        <div id="scan-label" role="status"></div>
        <div id="ph-groups" role="group" aria-label="Local roles"></div>
        <div class="fields">
          <label>Area<select id="ph-area"><option value="all">All listed areas</option></select></label>
          <label>Work setup<select id="ph-mode"><option value="both">On-site / Office / Field</option><option value="site">On-site / office</option><option value="field">Field</option></select></label>
          <label>Posted<select id="ph-age"><option value="48">Last 48 hours</option><option value="24">Last 24 hours</option></select></label>
        </div>
          <p id="ph-locality" class="hint" hidden></p>
        <div class="bar ph-status"><h3 id="ph-count" aria-live="polite"></h3><small id="ph-state" role="status"></small></div>
        <div id="ph-list"></div>
        <section id="other-block" hidden><h3 id="other-count"></h3><div id="other-list"></div></section>
        <section id="lead-block"><h3>New on the job board</h3><p id="lead-state"></p>
          <p class="hint">These dates show when the board listed each lead. The original posting may be older. Verify the employer’s date and work setup before applying. Excluded from match counts.</p>
          <a href="https://devglobaljobs.com" target="_blank" rel="noopener noreferrer">Powered by Dev Global Jobs</a>
          <div id="lead-list"></div>
        </section>
        <details id="ph-about"><summary>Employer coverage and location filters</summary>
          <p id="ph-employers"></p>
          <p>All 41 titles and related roles are matched against Philippine postings on every workstation load. SmartRecruiters and Dev Global Jobs are checked in pages of 100, up to 1,000 per feed. Recent results are cached for one hour. Checks run hourly while visible. Remote, hybrid and undated posts are excluded. Field roles are inferred from titles such as territory or field sales. Confirm travel and reporting location with the employer.</p>
          <p>GMA includes Metro Manila, Bulacan, Cavite, Laguna and Rizal. SGMA covers southern Metro Manila, Cavite and Laguna. South Luzon covers CALABARZON and Bicol. These are search areas and can overlap.</p>
        </details>
        <section class="ph-boards" aria-label="Local job board searches">
          <h3>Optional manual searches</h3>
          <p>These choices only affect external links. Automatic matching above checks every role.</p>
          <div class="fields">
            <label>Job title<select id="ph-title"></select></label>
            <label>Search location<select id="ph-target"></select></label>
          </div>
          <div id="ph-preview" aria-live="polite"></div>
          <div id="ph-searches"></div>
          <div id="ph-more"></div>
          <p class="hint">JobStreet and Indeed request the past day. LinkedIn uses your selected time window. The second row opens Google searches for recent pages. Check the original posting time, location and work setup on each site.</p>
        </section>
      </section>
      </div>
      <details id="boards" class="panel"><summary>Browse 35 job boards</summary>
      <section id="browse" aria-label="Job board directory">
        <div class="panel filters">
          <div class="fields">
            <label>Role or skill<input id="role" type="search" placeholder="GoHighLevel" maxlength="90"></label>
            <label>Find a site<input id="platform" type="search" placeholder="e.g. JobStreet"></label>
            <label>Category<select id="family"><option value="all">All categories</option></select></label>
          </div>
          <div id="roles"></div>
          <p class="hint">Search opens a board’s own results. Google · 24h searches that site for recent pages. Check the actual posting date and employer before applying. The 48-hour cutoff applies only to dashboard matches.</p>
        </div>
        <div class="bar"><h2 id="summary" aria-live="polite"></h2><button id="reset-sites">Clear site filters</button></div>
        <div id="directory"></div>
      </section>
      </details>`;
    initLocal();
    $('pay').oninput=event=>{
      if(event.target.id==='pay-unit')$('pay-rate').value='';
      comparePay();
    };
    comparePay();
    $('local-view').onclick=()=>selectView(true);
    $('results').onclick=()=>selectView(false);
    $('views').onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      const local=e.key==='Home'||(e.key!=='End'&&e.target.id==='results');
      selectView(local);
      $(local?'local-view':'results').focus();
    };
    selectView(new URLSearchParams(location.search).get('view')!=='remote');
    $('boards').ontoggle=()=>{if($('boards').open)drawBoards()};
    $('role').value=$('keyword').value;
    $('role').oninput=()=>{$('keyword').value=$('role').value;links()};
    $('platform').oninput=drawBoards;
    $('family').onchange=drawBoards;
    $('reset-sites').onclick=()=>{$('family').value='all';$('platform').value='';drawBoards()};
    families.forEach((name,i)=>$('family').append(new Option(name,String(i))));
    for(const word of presets){
      const btn=element('button','',word);
      btn.onclick=()=>{$('role').value=$('keyword').value=word;links()};
      $('roles').append(btn);
    }
    groups.forEach((label,i)=>{
      const btn=element('button','',label);
      btn.onclick=()=>{scope=i;render()};
      $('categories').append(btn);
    });
    for(const word of presets){
      const b=element('button','',word);
      b.onclick=()=>{$('keyword').value=word;links()};
      $('presets').append(b);
    }
    $('jump').onclick=()=>{
      $('keyword').focus({preventScroll:true});
      $('keyword').scrollIntoView({block:'center'});
    };
    if(new URLSearchParams(location.search).get('schedule')==='extra')$('schedule').value='extra';
    $('schedule').onchange=()=>{render();links()};
    $('query').oninput=render;
    $('order').onchange=$('window').onchange=render;
    $('keyword').oninput=links;
    $('refresh').onclick=()=>refresh(true);
    $('paste').onpaste=event=>{
      event.preventDefault();
      const html=event.clipboardData?.getData('text/html');
      if(!html || html.length>4000000){$('message').textContent='Copy the formatted job cards directly from the results page, up to one page at a time.';return}
      const rows=readCopiedHTML(html);
      if(!rows.length){$('message').textContent='No job cards with an exact posting time and link were found. Try copying a full results page in Chrome.';return}
      const before=sources.get(board).filter(j=>fresh(j,Date.now()));
      const joined=new Map(before.map(j=>[j.url,j]));
      rows.map(prepare).filter(Boolean).forEach(j=>joined.set(j.url,j));
      sources.set(board,[...joined.values()]);
      $('message').textContent=rows.length+' checked. '+(joined.size-before.length)+' new matches in 48 hours. Current filters still apply.';
      render();
    };
    links();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden && !host.hidden){render();refresh(false)}});
    window.addEventListener('pageshow',render);
    setInterval(()=>{
      if(!document.hidden && host.getClientRects().length)refresh(false);
    },HOUR);
  }
  function links() {
    const keyword=clean($('keyword').value);
    for(const b of root.querySelectorAll('#presets button,#roles button'))b.setAttribute('aria-pressed',String(b.textContent===keyword));
    const qs=new URLSearchParams({keywords:keyword,location:'Philippines',f_WT:'2',f_TPR:'r86400',sortBy:'DD'});
    const schedule=$('schedule').value;
    if(schedule==='part'||schedule==='extra')qs.set('f_JT','P');
    $('linkedin').querySelector('small').textContent=qs.has('f_JT')?'Part-time · 24h':'Remote · PH · 24h';
    $('linkedin').href='https://www.linkedin.com/jobs/search/?'+qs;
    $('olj').href='https://www.onlinejobs.ph/jobseekers/jobsearch?'+new URLSearchParams({jobkeyword:keyword});
    if($('boards').open)drawBoards();
  }
  function jobCard(j,now,ageControl='window') {
    const card=element('article');
    const top=element('div','top');
    top.append(element('span','source',j.source));
    const age=element('time');
    age.dateTime=new Date(j.posted).toISOString();
    age.title=dateTime(j.posted);
    age.innerHTML=timeIcon;
    age.append(ageLabel(now-j.posted));
    top.append(age);
    const link=element('a','job');
    link.href=j.url;
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.setAttribute('aria-label',j.title+' on '+j.source+' (opens in new tab)');
    link.append(element('h3','',j.title));
    const out=element('span','out');
    out.innerHTML=arrow;
    link.append(out);
    const meta=element('div','meta',[j.company,j.type,j.pay,j.area].filter(Boolean).join('  ·  '));
    const tags=element('div','tags');
    for(const hit of j.hits.slice(0,5))tags.append(element('span',hit.group<3?'core':'',hit.label));
    if(j.flexible)tags.append(element('span','','Flexible hours mentioned'));
    card.append(top,link,meta,tags);
    link.onclick=e=>{if(!fresh(j,Date.now(),+$(ageControl).value)){e.preventDefault();render()}};
    return card;
  }
  function render(){
    const now=Date.now(),hours=+$('window').value;
    const terms=clean($('query').value).toLowerCase().split(' ');
    const unique=new Map();
    for(const jobs of sources.values())for(const j of jobs){
      if(!fresh(j,now,hours))continue;
      const key=j.company?clean(j.company+' '+j.title).toLowerCase():j.url.split('?')[0];
      if(!unique.has(key) || unique.get(key).posted>j.posted)unique.set(key,j);
    }
    const schedule=$('schedule').value;
    $('schedule-note').hidden=schedule==='all';
    const filtered=[...unique.values()].filter(j=>{
      if(schedule!=='all'&&!j[schedule])return false;
      const index=[j.title,j.company,j.type,j.area,j.source,...j.hits.map(h=>h.label),j.hits.some(h=>h.label==='GoHighLevel')?'ghl highlevel':''].join(' ').toLowerCase();
      return (!scope||j.hits.some(h=>h.group===scope)) && terms.every(term=>index.includes(term));
    }).sort((a,b)=>($('order').value==='fit'?b.score-a.score:0)||b.posted-a.posted);
    [...$('categories').children].forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===scope)));
    $('count').textContent=filtered.length===1?'1 remote opening':filtered.length+' remote openings';
    const list=$('list');
    const focused=list.contains(root.activeElement)?root.activeElement?.href:null;
    list.replaceChildren(...filtered.map(j=>jobCard(j,now)));
    if(focused)Array.from(list.querySelectorAll('a')).find(a=>a.href===focused)?.focus({preventScroll:true});
    if(!filtered.length){
      const empty=element('div','empty');
      empty.append(element('h3','',loading?'Checking remote feeds…':'No matching openings'));
      if(!loading && ($('query').value||scope||hours!==48||schedule!=='all')){
        const reset=element('button','','Clear filters');
        reset.onclick=()=>{scope=0;$('query').value='';$('window').value='48';$('schedule').value='all';links();render();$('query').focus()};
        empty.append(reset);
      }else if(!loading)empty.append(element('p','','Try a board search or check back later. Only recent, dated matches are shown.'));
      list.append(empty);
    }
    const status=$('health');
    status.replaceChildren();
    for(const name of Object.keys(feeds)){
      const state=states.get(name);
      const row=element('div','feed');
      const label=state?.busy?'Checking…':state?.error?(state.time?'Cached · '+clock(state.time):'Unavailable'):state?.time?clock(state.time):'Waiting';
      row.append(element('span','',name),element('small',state?.error?'bad':state?.time?'ok':'',label));
      status.append(row);
    }
    clearTimeout(timer);
    const expiry=[...unique.values()].map(j=>Math.min(j.posted+hours*HOUR+1,j.expires||Infinity));
    timer=setTimeout(render,Math.max(1,Math.min(60000,...expiry.map(t=>t-now))));
  }
  async function refresh(manual){
    if(loading)return;
    const requested=Object.entries(feeds).filter(([name])=>{
      const state=states.get(name);
      return !state || Date.now()-state.attempt>=(manual?30000:HOUR);
    });
    if(!requested.length){
      if(manual){render();$('health').append(element('p','hint','Recently checked. Try again in a moment.'))}
      return;
    }
    loading=true;
    $('refresh').disabled=true;
    await Promise.all(requested.map(async ([name,[url,parse]])=>{
      const state={...states.get(name),attempt:Date.now(),busy:true,error:false};
      states.set(name,state);
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),14000);
      try{
        render();
        const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
        if(!response.ok)throw Error(response.status);
        const jobs=parse(await response.text());
        sources.set(name,jobs.map(prepare).filter(Boolean));
        state.time=Date.now();
      }catch{state.error=true}
      finally{clearTimeout(timeout);state.busy=false;render()}
    }));
    loading=false;
    $('refresh').disabled=false;
    render();
  }
  return {
    start(host){if(!root)init(host);fetchLocal()},
    open(host){if(!root)init(host);render();refresh(false);showLocal();fetchLocal()},
    focus(){$($('remote').hidden?'ph-area':'query').focus()}
  };
})();
