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
    return {...j,url,title,...fit,summary:undefined};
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
  function showBoards(open){
    $('matches').hidden=open;
    $('browse').hidden=!open;
    $('results').setAttribute('aria-pressed',String(!open));
    $('all-sites').setAttribute('aria-pressed',String(open));
    if(open){$('role').value=$('keyword').value;drawBoards()}
    $('views').scrollIntoView({block:'nearest'});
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
  function init(host) {
    root=host.attachShadow({mode:'open'});
    root.innerHTML=`
      <link rel="stylesheet" href="jobs/jobs.css?v=2">
      <header>
        <div>
          <div class="kicker">FORGE ONE AI <b>/</b> CAREERS</div>
          <h1>Job Hunt<span>.</span></h1>
          <p>Remote roles · Philippines & worldwide · Last 48 hours</p>
        </div>
        <img src="jobs/scope.svg" alt="" width="256" height="144">
      </header>
      <div id="views" role="group" aria-label="Job Hunt views">
        <button id="results" aria-pressed="true" aria-controls="matches">Matches</button>
        <button id="all-sites" aria-pressed="false" aria-controls="browse">Job boards <span>35</span></button>
      </div>
      <section id="browse" hidden aria-label="Job board directory">
        <div class="panel filters">
          <div class="fields">
            <label>Role or skill<input id="role" type="search" placeholder="GoHighLevel" maxlength="90"></label>
            <label>Find a site<input id="platform" type="search" placeholder="e.g. JobStreet"></label>
            <label>Category<select id="family"><option value="all">All categories</option></select></label>
          </div>
          <div id="roles"></div>
          <p class="hint">Search opens a board’s own results. Google · 24h searches that site for recent pages. Check the actual posting date and employer before applying. The 48-hour cutoff applies only to Matches.</p>
        </div>
        <div class="bar"><h2 id="summary" aria-live="polite"></h2><button id="reset-sites">Clear site filters</button></div>
        <div id="directory"></div>
      </section>
      <div id="matches">
      <button id="jump">Search OnlineJobs.ph &amp; LinkedIn ↓</button>
      <div class="columns">
        <section aria-label="Matched openings">
          <div class="tools">
            <label class="search">${lens}<input id="query" type="search" aria-label="Filter matches" placeholder="Filter by title, company or skill"></label>
            <select id="window" aria-label="Posting age"><option value="48">Last 48 hours</option><option value="24">Last 24 hours</option><option value="12">Last 12 hours</option><option value="6">Last 6 hours</option></select>
          </div>
          <div id="categories" role="group" aria-label="Skill filter"></div>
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
      </div></div>`;
    $('results').onclick=()=>showBoards(false);
    $('all-sites').onclick=()=>showBoards(true);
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
    $('linkedin').href='https://www.linkedin.com/jobs/search/?'+qs;
    $('olj').href='https://www.onlinejobs.ph/jobseekers/jobsearch?'+new URLSearchParams({jobkeyword:keyword});
    if(!$('browse').hidden)drawBoards();
  }
  function jobCard(j,now) {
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
    card.append(top,link,meta,tags);
    link.onclick=e=>{if(!fresh(j,Date.now(),+$('window').value)){e.preventDefault();render()}};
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
    const filtered=[...unique.values()].filter(j=>{
      const index=[j.title,j.company,j.type,j.area,j.source,...j.hits.map(h=>h.label),j.hits.some(h=>h.label==='GoHighLevel')?'ghl highlevel':''].join(' ').toLowerCase();
      return (!scope||j.hits.some(h=>h.group===scope)) && terms.every(term=>index.includes(term));
    }).sort((a,b)=>($('order').value==='fit'?b.score-a.score:0)||b.posted-a.posted);
    [...$('categories').children].forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===scope)));
    $('count').textContent=filtered.length===1?'1 opening':filtered.length+' openings';
    const list=$('list');
    const focused=list.contains(root.activeElement)?root.activeElement?.href:null;
    list.replaceChildren(...filtered.map(j=>jobCard(j,now)));
    if(focused)Array.from(list.querySelectorAll('a')).find(a=>a.href===focused)?.focus({preventScroll:true});
    if(!filtered.length){
      const empty=element('div','empty');
      empty.append(element('h3','',loading?'Checking remote feeds…':'No matching openings'));
      if(!loading && ($('query').value||scope||hours!==48)){
        const reset=element('button','','Clear filters');
        reset.onclick=()=>{scope=0;$('query').value='';$('window').value='48';render();$('query').focus()};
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
    open(host){if(!root)init(host);render();refresh(false)},
    focus(){$($('browse').hidden?'query':'platform').focus()}
  };
})();
