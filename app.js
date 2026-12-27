(() => {
  'use strict';
  const KEY='daybook.progress.v2';
  const app=document.querySelector('#app');
  const tabs=[...document.querySelectorAll('.tabs button')];
  const dialog=document.querySelector('#installDialog');
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeRead=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return {}}};
  let state={done:{},topics:{},notes:{},attempts:[],locks:{},cards:{},projects:{},...safeRead()};
  let catalog=null, tab='daily', selectedDay=1, openWeek=1, quizItemId=null, answers={}, quizFeedback=null, cardIndex=0, cardFlip=false, cardDeck='All';
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state))}catch{toast('Could not save. Check iPhone storage space.')}};
  const days=()=>catalog.days;
  const findItem=id=>days().flatMap(d=>d.items).find(x=>x.id===id);
  const sourceDay=item=>days().find(d=>d.items.some(x=>x.id===item.id));
  const questions=item=>item.questionIds.map(id=>catalog.questions.find(q=>q.id===id)).filter(Boolean);
  const done=item=>Boolean(state.done[item.id]);
  const titleFor=t=>t==='Build • Audio metadata check'?'Build an audio metadata checker':t==='Recall • Audio metadata check'?'Review your audio metadata checker':t.replace('Build • ','Build: ').replace('Recall • ','Review: ');
  const dateLabel=iso=>{const d=new Date(`${iso}T12:00:00`);return d.toLocaleDateString('en-IN',{day:'numeric',month:'short'})};
  const weekDays=n=>days().filter(d=>d.week===n);
  const getWeek=n=>catalog.weeks.find(w=>w.week===n);
  function toast(message){const el=document.querySelector('#toast');el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2000)}
  function setTab(next){tab=next;quizItemId=null;quizFeedback=null;answers={};render()}
  function lessonComplete(item){state.done[item.id]=new Date().toISOString();save();}
  function weekProgress(week){const lessons=weekDays(week).flatMap(d=>d.items);return [lessons.filter(done).length,lessons.length]}
  function daily(){
    const day=days()[Math.max(0,Math.min(selectedDay-1,days().length-1))], week=weekDays(day.week), item=day.items[0], module=getWeek(day.week);
    const strip=week.map(d=>`<button class="daypill ${d.day===day.day?'selected':''}" data-action="day" data-day="${d.day}"><span class="dow">${esc(d.weekday.slice(0,2))}</span><span class="num">${d.date.slice(-2).replace(/^0/,'')}</span><i class="dot ${d.items[0]&&done(d.items[0])?'done':''}"></i></button>`).join('');
    let html=`<div class="weekline"><div><p class="eyebrow">WEEK ${day.week} OF 26</p><strong>${dateLabel(week[0].date)} – ${dateLabel(week.at(-1).date)}</strong></div><button class="iconbtn" data-action="week-prev" aria-label="Previous week">‹</button><button class="iconbtn" data-action="week-next" aria-label="Next week">›</button></div><div class="daystrip">${strip}</div>`;
    if(!item)return html+`<section class="panel"><p class="eyebrow">${esc(day.weekday)} · ${dateLabel(day.date)}</p><h2>${day.kind==='protected'?'Day off':'Open buffer'}</h2><p class="subtle">${day.kind==='protected'?'No study planned today. Enjoy your break.':'Use this day for unfinished work or review.'}</p></section>`;
    const progress=weekProgress(day.week), ready=day.readingTopics.every((_,i)=>state.topics[`${item.id}:${i}`]);
    html+=`<section class="hero"><p class="eyebrow">DAY ${day.day} · ${item.minutes} MINUTES</p><h2>${esc(titleFor(item.title))}</h2><p>${esc(module.title)}</p><p class="weekprogress">${progress[0]} of ${progress[1]} lessons complete this week</p></section>`;
    html+=`<section class="panel"><p class="eyebrow">YOUR STUDY CHECKLIST</p><h2>What to read and practise</h2>${day.readingTopics.map((topic,i)=>`<label class="topic"><input type="checkbox" data-action="topic" data-item="${esc(item.id)}" data-index="${i}" ${state.topics[`${item.id}:${i}`]?'checked':''}><span>${esc(topic)}</span></label>`).join('')}`;
    if(item.title.startsWith('Build •')) html+=`<h3>Build steps</h3>${item.steps.map((s,i)=>`<div class="step"><span class="stepnum">${i+1}</span><span>${esc(s.instruction)}</span></div>`).join('')}`;
    const locked=state.locks[item.id]&&Date.parse(state.locks[item.id])>Date.now();
    html+=`<button class="button" data-action="start-quiz" data-item="${esc(item.id)}" ${(!ready||done(item))?'disabled':''}>${done(item)?'✓ Completed':ready?'□ Mark complete · answer all questions':'Check every topic to continue'}</button>`;
    if(locked)html+=`<p class="callout">Quiz retry unlocks after your five-minute review period.</p>`;
    html+=`</section><section class="panel"><h2>What I learned</h2><textarea class="note" data-action="note" data-item="${esc(item.id)}" placeholder="Write a short note…">${esc(state.notes[item.id]||'')}</textarea></section>`;
    const resourceSet=module.resources||{};
    const resourceKeys=day.week>=17?['C++','Git','Linux','Algorithms']:day.week>=14?['Audio','PyTorch','Algorithms']:day.week>=12?['PyTorch','Algorithms']:day.week>=6?['NumPy','Pandas','SQL','Algorithms']:['Python','Git','Linux','Algorithms'];
    const resources=[...new Set(resourceKeys.flatMap(k=>resourceSet[k]||[]))];
    html+=`<details class="panel"><summary><strong>Reading sources</strong></summary><ul>${resources.map(url=>`<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(new URL(url).hostname.replace('www.',''))} reference</a></li>`).join('')}</ul></details>`;
    if(day.week%2===0&&day.day%7===0&&module.projectTitle)html+=projectCard(module);
    const cardIds=item.title.startsWith('Build •')?weekDays(day.week).filter(d=>d.day<day.day).flatMap(d=>d.items.flatMap(i=>i.cardIds)):item.cardIds;
    if(cardIds.length)html+=`<button class="button secondary" data-action="open-cards" data-cards="${esc(cardIds.join(','))}">Practice ${item.title.startsWith('Build •')?'this week’s':'lesson'} flashcards</button>`;
    return html;
  }
  function projectCard(w){return `<section class="project"><p class="eyebrow">TWO-WEEK PROJECT</p><h3>${esc(w.projectTitle)}</h3><p>${esc(w.projectBrief)}</p><ul>${w.projectDeliverables.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><textarea data-action="project-note" data-week="${w.week}" placeholder="Project notes…">${esc(state.projects[w.week]||'')}</textarea></section>`}
  function plan(){let html=`<div class="page-head"><div><p class="eyebrow">PYTHON · AUDIO · ML · C++</p><h1>26-week plan</h1></div></div><p class="subtle">${catalog.days.filter(d=>d.items.length).length} study days · ${catalog.days.filter(d=>d.kind==='protected').length} days off · ${catalog.days.filter(d=>d.kind==='buffer').length} open buffers</p>`;
    for(const w of catalog.weeks){const ds=weekDays(w.week),count=weekProgress(w.week),open=openWeek===w.week;html+=`<section class="weekcard"><button class="weektoggle" data-action="toggle-week" data-week="${w.week}"><span><span class="eyebrow">WEEK ${w.week} · ${dateLabel(ds[0].date)} – ${dateLabel(ds.at(-1).date)}</span><h2>${esc(w.title)}</h2><span class="subtle">${count[0]} of ${count[1]} complete</span></span><b>${open?'−':'+'}</b></button>${open?`<div class="weekdays">${ds.map(d=>{const it=d.items[0];return `<button class="planrow" data-action="day" data-day="${d.day}"><span class="date">${dateLabel(d.date)}</span><span class="topicname">${esc(it?titleFor(it.title):d.kind==='buffer'?'Open buffer':'Day off')}${it?`<span class="rowmeta">${done(it)?'Quiz passed':`${it.minutes} min · ${questions(it).length} questions`}</span>`:''}</span>${it&&done(it)?'<span class="checkmark">✓</span>':'›'}</button>`}).join('')}</div>${w.projectTitle?projectCard(w):''}`:''}</section>`}
    return html;
  }
  function quizPage(){if(quizItemId)return quizView();const lessons=days().flatMap(d=>d.items);return `<div class="page-head"><div><p class="eyebrow">156 LESSON CHECKS</p><h1>Knowledge checks</h1></div></div><p class="subtle">Answer both questions correctly after checking the reading topics.</p>${lessons.map(it=>`<button class="planrow panel" data-action="start-quiz" data-item="${esc(it.id)}"><span class="topicname">${esc(titleFor(it.title))}<span class="rowmeta">${done(it)?'Passed':'Week '+sourceDay(it).week+' · '+questions(it).length+' questions'}</span></span>${done(it)?'<span class="checkmark">✓</span>':'›'}</button>`).join('')}`}
  function quizView(){const item=findItem(quizItemId),day=sourceDay(item),qs=questions(item),blocked=state.locks[item.id]&&Date.parse(state.locks[item.id])>Date.now(),ready=day.readingTopics.every((_,i)=>state.topics[`${item.id}:${i}`]);if(!item)return '<p>Lesson not found.</p>';let html=`<div class="page-head"><div><p class="eyebrow">WEEK ${day.week} · DAY ${day.day}</p><h1>Knowledge check</h1></div><button class="iconbtn" data-action="quiz-back">×</button></div><p class="subtle">${esc(titleFor(item.title))}</p>`;
    if(done(item))return html+'<section class="panel"><p class="callout success">✓ All questions correct. Lesson complete.</p><button class="button secondary" data-action="quiz-back">Back to today</button></section>';
    if(blocked)return html+`<p class="callout">Review your lesson before retrying. Available in <strong>${Math.ceil((Date.parse(state.locks[item.id])-Date.now())/1000)}</strong> seconds.</p><button class="button secondary" data-action="quiz-back">Back to today</button>`;
    if(!ready)return html+'<p class="callout">Check each reading topic on the Daily page before taking this quiz.</p><button class="button secondary" data-action="quiz-back">Back to lesson</button>';
    html+='<section class="panel">';
    qs.forEach((q,i)=>{html+=`<div class="question"><p class="eyebrow">QUESTION ${i+1} OF ${qs.length}</p><h3>${esc(q.stem)}</h3>${q.options.map((o,j)=>{const picked=answers[q.id]===j,correct=quizFeedback&&j===q.correctIndex,wrong=quizFeedback&&picked&&!correct;return `<button class="option ${picked?'selected':''} ${correct?'correct':''} ${wrong?'wrong':''}" data-action="answer" data-question="${esc(q.id)}" data-option="${j}"><i class="radio"></i><span>${esc(o)}</span></button>`}).join('')}${quizFeedback?`<p class="subtle">${answers[q.id]===q.correctIndex?'Correct.':`Correct answer: ${esc(q.options[q.correctIndex])}`}</p>`:''}</div>`});
    html+=quizFeedback?`<p class="callout">At least one answer needs review. Both questions must be correct in the same attempt. Retry is available after five minutes.</p><button class="button secondary" data-action="quiz-back">Review lesson</button>`:`<button class="button" data-action="submit-quiz" data-item="${esc(item.id)}" ${Object.keys(answers).length!==qs.length?'disabled':''}>Check all answers</button>`;
    return html+'</section>';
  }
  function cardsPage(){const decks=['All','Daybook','Git','Linux'];let due=catalog.cards.filter(c=>(cardDeck==='All'||(cardDeck==='Daybook'?!c.deck:c.deck===cardDeck))&&(!state.cards[c.id]||Date.parse(state.cards[c.id])<=Date.now()));let html=`<div class="page-head"><div><p class="eyebrow">SPACED RECALL</p><h1>Flashcards</h1></div></div><div class="deckrow">${decks.map(d=>`<button class="deckchip ${cardDeck===d?'chosen':''}" data-action="deck" data-deck="${d}">${d}</button>`).join('')}</div>`;if(!due.length)return html+`<section class="empty"><h2>No cards due</h2><p>Switch decks or return later. Cards never mark lessons complete.</p></section>`;cardIndex=Math.min(cardIndex,due.length-1);const c=due[cardIndex];return html+`<p class="subtle">${cardDeck} · Card ${cardIndex+1} of ${due.length} due</p><button class="cardflip" data-action="flip-card"><span class="eyebrow">${cardFlip?'ANSWER':'RECALL'} · TAP TO FLIP</span><h2>${esc(cardFlip?c.back:c.front)}</h2></button>${cardFlip?`<section class="panel"><h3>How well did you remember?</h3><div class="ratings">${[['Again',10/1440],['Hard',1],['Good',2],['Easy',4]].map(([n,d])=>`<button data-action="rate-card" data-card="${esc(c.id)}" data-days="${d}">${n}</button>`).join('')}</div></section>`:''}`}
  function statsPage(){const lessons=days().flatMap(d=>d.items),complete=lessons.filter(done).length,attempts=state.attempts||[],byItem=new Map();for(const a of attempts){if(!byItem.has(a.itemId))byItem.set(a.itemId,a)}const first=[...byItem.values()],accuracy=first.length?Math.round(first.filter(a=>a.correct).length/first.length*100):0,misses=attempts.filter(a=>!a.correct).length;return `<div class="page-head"><div><p class="eyebrow">YOUR LOCAL PROGRESS</p><h1>Stats</h1></div></div><section class="panel"><h2>${complete} of ${lessons.length} lessons complete</h2><div class="bar"><i style="width:${lessons.length?complete/lessons.length*100:0}%"></i></div><p class="subtle">${Math.round(lessons.length?complete/lessons.length*100:0)}% through the 26-week plan</p></section><div class="statsgrid"><section class="statcard"><strong>${accuracy}%</strong><span>first-attempt accuracy</span></section><section class="statcard"><strong>${attempts.length}</strong><span>answers recorded</span></section><section class="statcard"><strong>${misses}</strong><span>answers to revisit</span></section><section class="statcard"><strong>${Object.keys(state.notes).filter(k=>state.notes[k]).length}</strong><span>lesson notes</span></section></div><section class="panel"><h2>Save a backup</h2><p class="subtle">Your browser keeps the main copy on this iPhone. Export a backup before clearing Safari website data.</p><button class="button secondary" data-action="export">Export progress file</button><label class="button outline" style="display:block;text-align:center">Import progress file<input type="file" accept="application/json,.json" data-action="import" hidden></label><button class="button outline" data-action="install-help">Add Daybook to Home Screen</button></section>`}
  function render(){tabs.forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));app.innerHTML=tab==='daily'?daily():tab==='plan'?plan():tab==='quiz'?quizPage():tab==='cards'?cardsPage():statsPage()}
  function openQuiz(id){quizItemId=id;answers={};quizFeedback=null;tab='quiz';render()}
  function onClick(e){const el=e.target.closest('[data-action]');if(!el||el.tagName==='INPUT'&&el.type==='checkbox')return;const a=el.dataset.action;
    if(a==='day'){selectedDay=Number(el.dataset.day);tab='daily';render()}
    else if(a==='week-prev'){selectedDay=Math.max(1,selectedDay-7);render()}
    else if(a==='week-next'){selectedDay=Math.min(182,selectedDay+7);render()}
    else if(a==='toggle-week'){openWeek=openWeek===Number(el.dataset.week)?0:Number(el.dataset.week);render()}
    else if(a==='start-quiz')openQuiz(el.dataset.item)
    else if(a==='quiz-back'){quizItemId=null;answers={};quizFeedback=null;tab='daily';render()}
    else if(a==='answer'){answers[el.dataset.question]=Number(el.dataset.option);render()}
    else if(a==='submit-quiz'){const it=findItem(el.dataset.item),qs=questions(it),correct=qs.every(q=>answers[q.id]===q.correctIndex),now=new Date().toISOString();state.attempts||=[];qs.forEach(q=>state.attempts.push({itemId:it.id,questionId:q.id,option:answers[q.id],correct:answers[q.id]===q.correctIndex,date:now}));if(correct){lessonComplete(it);toast('All correct. Lesson complete!')}else{state.locks[it.id]=new Date(Date.now()+300000).toISOString();save();toast('Review for five minutes, then retry.')}quizFeedback=true;render()}
    else if(a==='open-cards'){tab='cards';cardIndex=0;cardFlip=false;render()}
    else if(a==='deck'){cardDeck=el.dataset.deck;cardIndex=0;cardFlip=false;render()}
    else if(a==='flip-card'){cardFlip=!cardFlip;render()}
    else if(a==='rate-card'){state.cards[el.dataset.card]=new Date(Date.now()+Number(el.dataset.days)*86400000).toISOString();save();cardFlip=false;cardIndex=0;render()}
    else if(a==='export')exportProgress()
    else if(a==='install-help'){if(!dialog.open)dialog.showModal()}
  }
  function onChange(e){const el=e.target;if(el.dataset.action==='topic'){const key=`${el.dataset.item}:${el.dataset.index}`;state.topics[key]=el.checked;save();render()}
    else if(el.dataset.action==='import'&&el.files[0]){const reader=new FileReader();reader.onload=()=>{try{const backup=JSON.parse(reader.result);if(!backup||backup.version!==2||!backup.progress)throw Error();state={...state,...backup.progress};save();render();toast('Progress imported.')}catch{toast('That progress file could not be read.')}};reader.readAsText(el.files[0])}}
  function exportProgress(){const blob=new Blob([JSON.stringify({version:2,exportedAt:new Date().toISOString(),progress:state},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='daybook-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  function onInput(e){const el=e.target;if(el.dataset.action==='note'){state.notes[el.dataset.item]=el.value;save()}if(el.dataset.action==='project-note'){state.projects[el.dataset.week]=el.value;save()}}
  tabs.forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));
  app.addEventListener('click',onClick);app.addEventListener('change',onChange);app.addEventListener('input',onInput);
  document.querySelector('#installHelp').addEventListener('click',()=>dialog.showModal());dialog.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  fetch('catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json()}).then(data=>{catalog=data;const today=new Date(),fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}),iso=fmt.format(today);selectedDay=days().find(d=>d.date>=iso)?.day||182;render();if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{})}).catch(()=>{app.innerHTML='<section class="panel"><h2>Plan could not load</h2><p class="subtle">Open Daybook while connected once, then try again.</p></section>'});
})();
