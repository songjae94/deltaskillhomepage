/* Local study fixtures. Never use these as purchased or published resources. */
(() => {
  const mode=window.SiteEnvironment?.config.environment;
  const cfg=window.SiteEnvironment?.config;
  const review=mode==='preview' && cfg.profile==='g3-full-review' && cfg.siteOrigin===location.origin;
  if(!review && mode!=='dev' && (mode || !['localhost','127.0.0.1','[::1]'].includes(location.hostname)))return;
  if(window.LocalStudyFixture)return;
  window.LocalStudyFixture=Object.freeze({synthetic:true});
  const label='합성 시험 자료';
  const sample=i=>{
    const options=['하나','둘','셋','넷','다섯'], answer=i%5, id='sample-'+i;
    return {id,title:label+' '+(i+1),short:label,source:label,question:label+' · '+options[answer]+'을 고르세요.',options,correct:answer,answer,solution:[options[answer]]};
  };
  const questions=Array.from({length:30},(_,i)=>sample(i));
  window.FinalsIntegralBank={easy:sample(0),middle:sample(1),hard:sample(2),timed:questions};
  window.timedBank=questions.map(q=>({topic:q.title,body:q.question,choices:q.options.slice(),answer:q.answer}));
  const e=questions[0], material='/__local-study/source.html';
  window.DSCatalog=[{sku:'synthetic-only',subject:label,subjectCode:'synthetic',grade:label,unit:label,count:1,previewPages:[],pdf:'',formats:[],layouts:[],source:label,sha256:'',samplePdfPages:0}];
  window.DSBasicExamV34={version:'local-synthetic',examLabel:label,cardWidth:360,canonical:false,questions:[{...e,id:'synthetic-basic',version:'fixture',sourceTitle:label,subject:label,unit:label,difficulty:label,points:1,canonical:false,questionFrame:material,solutionFrame:material}]};
  window.DSStudentDeskPracticeBank=[{course:label,type:label,level:1,subject:label,unit:label,book:null,rights:'fixture-only',sourceKind:'synthetic',id:'synthetic-desk',originalQuestionId:'',originalVersion:'',answer:e.answer,prompt:e.question,hint:e.options[0],solution:e.solution,options:e.options,version:'fixture'}];
  window.DSFinalPracticeBank=[{id:'synthetic-practice',grade:1,level:1,version:'fixture',unit:label,prompt:e.question,answer:e.answer,solution:e.solution[0]}];
  window.addEventListener('DOMContentLoaded',()=>{
    const note=document.createElement('aside');
    note.setAttribute('role','note');
    note.className='local-study-fixture-note';
    note.textContent='로컬 합성 시험 자료';
    document.body.appendChild(note);
  },{once:true});
})();
