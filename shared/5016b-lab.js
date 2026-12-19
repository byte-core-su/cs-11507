/* Shared 5016B learning laboratory. Independent from legacy visited/puzzle records. */
(function (global) {
    'use strict';
    const {tasks,digits} = global.ElevatorLabData;
    const clone = value => JSON.parse(JSON.stringify(value));
    const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
    const el = (tag, cls='', label) => {
        const node=document.createElement(tag);
        if(cls)node.className=cls;
        if(label!==undefined)node.textContent=String(label);
        return node;
    };
    const btn=(label,cls='e-lab-button')=>{const b=el('button',cls,label);b.type='button';return b;};
    const display=v=>v==null?'—':Array.isArray(v)?v.join('、'):String(v);
    function makeStore(term,preview) {
        const p=global.LearnerProfile, sid=p?.readLocalProfile?.()?.studentId;
        const key='5016b-practical-v1.'+term;
        const allowed=()=>!preview&&Boolean(sid&&p?.hasActiveSession?.()&&p.readLocalProfile?.()?.studentId===sid);
        const load=()=>{
            if(!allowed())return null;
            try {
                const raw=global.localStorage&&p.studentStorageKey?global.localStorage.getItem(p.studentStorageKey(key,sid)):undefined;
                const r=raw===undefined?p.readStudentTermStorage(key,{},sid):raw===null?{}:JSON.parse(raw);
                return r&&typeof r==='object'&&!Array.isArray(r)?r:null;
            } catch(_){return null;}
        };
        return {read:()=>load()||{},save(id){
            if(!allowed())return false;
            try {
                const records=load();
                if(!records)return false;
                if(!records[id])p.writeStudentTermStorage(key,{...records,[id]:new Date().toISOString()},sid);
                return true;
            }catch(_){ return false; }
        }};
    }
    function mount(container,term,unit,{preview=false}={}) {
        const defs=tasks[term]?.[unit];
        if(!container||!defs)return ()=>{};
        const store=makeStore(term,preview), models=defs.map(def=>({
            state:clone(def.initial),done:false,touched:false,history:[],trace:[],counter:0,timer:null
        }));
        let index=0, active=true, current=null, gesture=null, audioContext=null, audioNodes=[];
        const root=el('section','e-lab');
        root.setAttribute('aria-label','5016B 親手操作評量');
        const heading=el('header','e-lab-heading');
        heading.append(el('h3','','親手操作與程式檢核'));
        const progress=el('p','e-lab-progress');
        heading.append(progress);
        root.append(heading,el('p','e-lab-intro','可自由選擇三種任務。只有親自操作並符合條件，才會標記本次完成。此處為模擬，不會控制真實硬體。'));
        const nav=el('nav','e-lab-nav');
        nav.setAttribute('aria-label','選擇實作任務');
        const links=defs.map((def,i)=>{
            const b=btn((i+1)+'. '+def.kind+'｜'+def.title,'e-lab-tab');b.dataset.task=String(i);
            b.addEventListener('click',e=>{if(e.isTrusted&&active)select(i);});
            nav.append(b);return b;
        });
        const body=el('div','e-lab-body');
        root.append(nav,body);container.replaceChildren(root);
        const getModel=()=>models[index];
        const getDef=()=>defs[index];
        function stopAudio(){
            for(const node of audioNodes){try{node.stop();}catch(_){}}
            audioNodes=[];
            if(audioContext){try{audioContext.close()?.catch?.(()=>{});}catch(_){}audioContext=null;}
        }
        function listen(event){
            if(!event.isTrusted||!active)return;
            const s=getModel().state, played=s.played||[];
            if(!played.length)return;
            stopAudio();
            try {
                const AC=global.AudioContext||global.webkitAudioContext;
                if(!AC)return;
                audioContext=new AC();audioContext.resume?.().catch?.(()=>{});
                let start=audioContext.currentTime+.03;
                const length=(s.lastMs||s.last?.[2]||150)/1000, gap=(s.last?.[3]||0)/1000;
                for(const freq of played){
                    const oscillator=audioContext.createOscillator(), gain=audioContext.createGain();
                    oscillator.frequency.value=freq; oscillator.type='sine';
                    gain.gain.setValueAtTime(.035,start);
                    gain.gain.exponentialRampToValueAtTime(.001,start+Math.max(.02,length));
                    oscillator.connect(gain);gain.connect(audioContext.destination);
                    oscillator.start(start);oscillator.stop(start+length);
                    audioNodes.push(oscillator);start+=length+gap;
                }
            }catch(_){ setFeedback('此瀏覽器暫時無法播放聲音，仍可查看音符及時間。','warning'); }
        }
        function cancelHold(m){if(m.timer!==null)clearTimeout(m.timer);m.timer=null;}
        function updateNav(){
            const records=store.read();
            const all=Object.values(tasks[term]).flat();
            const completed=defs.filter(d=>records[d.id]).length;
            const total=all.filter(d=>records[d.id]).length;
            progress.textContent='本次 '+models.filter(m=>m.done).length+' / '+defs.length+'｜本機已保存 '+completed+' / '+defs.length+'（全學期 '+total+' / '+all.length+'）';
            links.forEach((b,i)=>{
                b.textContent=(models[i].done?'✓ ':records[defs[i].id]?'曾達標 · ':'')+(i+1)+'. '+defs[i].kind+'｜'+defs[i].title;
                b.setAttribute('aria-current',String(i===index));b.dataset.done=String(models[i].done);
            });
        }
        function setFeedback(message,kind='info'){
            if(!current)return;
            current.feedback.textContent=message;current.feedback.dataset.kind=kind;
        }
        function evaluate(m,def) {
            cancelHold(m);
            if(m.done){current.status.textContent=def.pass(m.state)?'✓ 已完成':'✓ 本次曾達標';current.card.dataset.state='done';setFeedback(def.pass(m.state)?'目前符合完成條件。':'保留本次達標紀錄，你可以繼續實驗。','success');return;}
            current.status.textContent='尚未完成';current.card.dataset.state='pending';
            if(!m.touched||!def.pass(m.state)){
                if(def.prediction&&m.state.predictionChecked&&!m.state.verified){
                    setFeedback('這次預測未通過。請還原執行前狀態或重新操作，修正預測後再執行。','warning');
                }else setFeedback('依完成條件繼續操作；可還原或重新開始。');
                return;
            }
            const finish=()=>{
                if(!active||getModel()!==m||!m.touched||!def.pass(m.state))return;
                m.timer=null;m.done=true;
                const saved=store.save(def.id);
                current.status.textContent='✓ 已完成';current.card.dataset.state='done';
                setFeedback(saved?'✓ 達標，已獨立保存本機實作紀錄。':'✓ 本次達標。未登入、預覽模式或本機儲存不可用，不會寫入學習紀錄。','success');
                updateNav();
            };
            if(def.hold){
                current.status.textContent='達標，請保持 '+def.hold/1000+' 秒';current.card.dataset.state='holding';
                setFeedback('請維持指定狀態，不再改動。','info');m.timer=setTimeout(finish,def.hold);
            }else finish();
        }
        function change(event,key,next,label,steps,group=false){
            if(!event.isTrusted||!active)return;
            const m=getModel(),def=getDef();
            if(same(m.state,next)){if(m.timer===null)setFeedback('這次操作未改變狀態。','warning');return;}
            const grouped=Boolean(group&&gesture?.key===key&&gesture.saved);
            if(!grouped){
                m.history.push({state:clone(m.state),touched:m.touched,trace:clone(m.trace),counter:m.counter});
                if(m.history.length>100)m.history.shift();
                m.counter++;
                if(group&&gesture) {gesture.saved=true;gesture.before=clone(m.state);}
            }
            const before=grouped?gesture.before:m.state;
            const old=new Map(def.result(before));
            const changed=def.result(next).flatMap(([name,value])=>display(old.get(name))===display(value)?[]:[name+'：'+display(old.get(name))+' → '+display(value)]);
            if(!changed.length)changed.push('已更新程式設定或狀態。');
            const entry={number:m.counter,label,steps,changed};
            m.trace=grouped?[...m.trace.slice(0,-1),entry]:[...m.trace.slice(-11),entry];
            m.state=next;m.touched=true;paint();evaluate(m,def);
        }
        function setControl(e,key,value,group=false){
            if(!e.isTrusted||!active)return;
            const m=getModel(),def=getDef(),c=def.controls.find(c=>c.key===key);
            if(!c||c.type==='action')return;
            if(c.type==='range'){
                const n=Number(value);
                if(value===''||!Number.isFinite(n)||n<c.min||n>c.max||Math.abs((n-c.min)/c.step-Math.round((n-c.min)/c.step))>1e-6){
                    paint();setFeedback('請輸入 '+c.min+' 到 '+c.max+'、間隔 '+c.step+' 的有效數值。','warning');return;
                }
                value=n;
            }else if(!c.values.some(([v])=>v===value))return;
            if(m.state[key]===value){paint();return;}
            const next={...m.state,[key]:value};
            if(def.prediction){next.verified=false;next.predictionChecked=false;}
            if(def.view==='matrix-edit')next.matched=false;
            change(e,key,next,'設定 '+c.label+' = '+(c.type==='choice'?c.values.find(([v])=>v===value)[1]:value),
                ['設定／預覽：'+c.label+' = '+display(value)],group);
        }
        function execute(e,key){
            if(!e.isTrusted||!active)return;
            const m=getModel(),def=getDef(),c=def.controls.find(c=>c.key===key&&c.type==='action');
            if(!c)return;
            const checking=def.prediction&&def.verify===key;
            if(checking&&!m.state.prediction){setFeedback('請先選擇預測答案，再執行。','warning');return;}
            if(checking&&m.state.predictionChecked){setFeedback('本次預測已驗證；如要重試，先還原執行前狀態或重新操作。','warning');return;}
            gesture=null;
            const next=c.update(clone(m.state));
            if(same(m.state,next)){setFeedback('此積木目前未改變狀態，請檢查條件。','warning');return;}
            let steps=c.trace(next);
            if(checking){
                next.predictionChecked=true;next.verified=m.state.prediction===def.prediction.expected(m.state);
                steps=['預測：'+m.state.prediction,...steps,'預測檢核：'+(next.verified?'符合':'不符合')];
            }
            change(e,key,next,c.label,steps);
        }
        function choosePrediction(e,value){
            if(!e.isTrusted||!active)return;
            const m=getModel(),def=getDef();
            if(!def.prediction.options.includes(value))return;
            if(m.state.predictionChecked){setFeedback('請先還原執行前狀態，再更改預測。','warning');return;}
            gesture=null;
            change(e,'prediction',{...m.state,prediction:value,verified:false},'選擇預測',['記錄預測：'+value+'（尚未執行）']);
        }
        function togglePixel(e,i){
            if(!e.isTrusted||!active||getDef().view!=='matrix-edit')return;
            const m=getModel(),cells=m.state.cells.slice();cells[i]=1-cells[i];
            gesture=null;change(e,'pixel',{...m.state,cells,matched:false},'矩陣像素：第 '+(Math.floor(i/8)+1)+' 列、第 '+(i%8+1)+' 欄',
                ['寫入像素 '+(Math.floor(i/8)+1)+','+(i%8+1)+' = '+cells[i]]);
        }
        function stageSet(e,key,value){gesture=null;setControl(e,key,value);}
        function stageActionButton(def,key,label){
            const c=def.controls.find(c=>c.key===key&&c.type==='action');
            if(!c)return null;
            const b=btn(label||c.label,'e-lab-stage-button');b.dataset.token='action-'+key;
            b.addEventListener('click',e=>execute(e,key));return b;
        }
        function stageChoiceButton(def,key,value,label){
            const c=def.controls.find(c=>c.key===key&&c.type!=='action');
            if(!c)return null;
            const b=btn(label,'e-lab-stage-button');b.dataset.token=key+'-'+value;
            b.setAttribute('aria-pressed',String(getModel().state[key]===value));
            b.addEventListener('click',e=>stageSet(e,key,value));return b;
        }
        function matrix(cells,editable=false,caption='8×8 LED 矩陣'){
            const wrap=el('figure','e-lab-matrix-wrap');wrap.append(el('figcaption','',caption));
            const grid=el('div','e-lab-matrix');
            for(let i=0;i<64;i++){
                const label='第 '+(Math.floor(i/8)+1)+' 列第 '+(i%8+1)+' 欄，'+(cells[i]?'亮':'滅');
                const node=editable?btn('','e-lab-pixel'):el('span','e-lab-pixel');
                node.dataset.on=String(Boolean(cells[i]));node.setAttribute('aria-label',label);
                if(editable){node.dataset.token='pixel-'+i;node.setAttribute('aria-pressed',String(Boolean(cells[i])));node.title=label;node.addEventListener('click',e=>togglePixel(e,i));}
                grid.append(node);
            }
            wrap.append(grid);return wrap;
        }
        function renderStage(def,s,box){
            const focus=document.activeElement, token=box.contains?.(focus)?focus?.dataset?.token:null;
            const canvas=el('div','e-lab-scene e-lab-scene--'+def.view);
            const tools=el('div','e-lab-stage-tools');
            const tool=b=>{if(b)tools.append(b);};
            const floors=()=>{
                if(!def.controls.some(c=>c.key==='target'))return;
                for(let n=1;n<=8;n++)tool(stageChoiceButton(def,'target',n,n+'F'));
            };
            if(def.view==='motor'){
                const reel=el('div','e-lab-reel','⚙');reel.dataset.running=String(s.actual!==0);
                const shaft=el('div','e-lab-gate-track');
                const gate=el('div','e-lab-gate','柵門');gate.style.top=(6-s.pos)/6*76+'%';
                shaft.append(gate);canvas.append(reel,shaft,el('strong','e-lab-scene-label','轉速 '+s.actual+'｜位置 '+s.pos));
                for(const [v,l] of [[-200,'設定下降 −200'],[0,'設定 0'],[200,'設定上升 200']])tool(stageChoiceButton(def,'speed',v,l));
                tool(stageActionButton(def,'run'));tool(stageActionButton(def,'stop'));
            }else if(def.view==='sensor'||def.view==='platform'){
                const track=el('div','e-lab-train-track'), station=el('div','e-lab-sensor','感測器');
                const train=el('div','e-lab-train','🚆');if(def.controls.some(c=>c.key==='distance'))track.dataset.draggable='true';train.style.left=(5+(s.distance-5)/95*74)+'%';
                track.append(station,train);canvas.append(track,el('strong','e-lab-scene-label',s.distance+' cm'));
                if(def.view==='platform'){
                    const gate=el('div','e-lab-platform-gate',s.phase==='moving'?'柵門移動中':s.gate==='up'?'柵門升起':'柵門下降');
                    gate.dataset.down=String(s.gate==='down');canvas.append(gate,el('div','e-lab-scene-label','警示音 '+s.buzz+' 聲｜馬達 '+s.motor));
                }
                for(const v of [15,20,40])tool(stageChoiceButton(def,'distance',v,v+' cm'));
                tool(stageActionButton(def,def.view==='platform'?'step':'measure'));
            }else if(def.view==='matrix'||def.view==='matrix-edit'){
                canvas.append(matrix(s.cells,def.view==='matrix-edit',def.view==='matrix-edit'?'點選修改像素':'目前矩陣'));
                if(def.view==='matrix-edit')canvas.append(matrix(digits[3],false,'參考：數字 4'));
                floors();tool(stageActionButton(def,def.view==='matrix-edit'?'test':'display'));
            }else if(['strip','lift','system'].includes(def.view)){
                const tower=el('div','e-lab-tower');
                for(let n=8;n>=1;n--){
                    const row=el('div','e-lab-floor');
                    row.dataset.current=String(s.current===n);row.dataset.target=String(s.target===n);
                    const lamp=el('span','e-lab-lamp');lamp.dataset.on=String((s.lit??s.led)===n);
                    row.append(el('span','',n+'F'),lamp,el('span','',s.current===n?'電梯':s.target===n?'目標':''));
                    const control=def.controls.find(c=>c.key==='target');
                    if(control){
                        const pick=stageChoiceButton(def,'target',n,'選 '+n+'F');row.append(pick);
                    }
                    tower.append(row);
                }
                canvas.append(tower);
                if(def.view==='system')canvas.append(matrix(digits[s.display-1],false,'矩陣顯示'));
                canvas.append(el('strong','e-lab-scene-label',s.current+'F → '+s.target+'F'+(s.motor!==undefined?'｜馬達 '+s.motor:'')));
                tool(stageActionButton(def,def.view==='lift'?'tick':'step'));tool(stageActionButton(def,'update'));
            }else if(def.view==='sound'||def.view==='melody'){
                const seq=s.played||[], sound=el('div','e-lab-sound');
                sound.append(el('strong','e-lab-scene-label','🔊 蜂鳴器（腳位 8）'),el('p','',seq.length?'上次模擬播放':'尚未執行'));
                const bars=el('div','e-lab-wave');
                seq.forEach((v,i)=>{const bar=el('span','e-lab-note',v+' Hz');bar.style.height=(42+(v-131)/2)+'px';bar.title='第 '+(i+1)+' 音';bars.append(bar);});
                sound.append(bars);canvas.append(sound);
                if(def.view==='melody'){tool(stageActionButton(def,'do'));tool(stageActionButton(def,'so'));tool(stageActionButton(def,'clear'));}
                else for(const v of [131,165,196])tool(stageChoiceButton(def,'freq',v,v+' Hz'));
                tool(stageActionButton(def,'play'));
                if(seq.length){const listenBtn=btn('♪ 聆聽上次模擬','e-lab-stage-button');listenBtn.dataset.token='listen';listenBtn.addEventListener('click',listen);tool(listenBtn);}
            }
            box.replaceChildren(canvas,tools);
            if(token){const newFocus=[...box.querySelectorAll('[data-token]')].find(n=>n.dataset.token===token);newFocus?.focus({preventScroll:true});}
        }
        function rangeField(c,stage=false){
            const input=el('input','e-lab-range');input.type='range';input.min=c.min;input.max=c.max;input.step=c.step;
            input.setAttribute('aria-label',stage?'拖曳列車位置':c.label);
            input.dataset.control=c.key;
            input.addEventListener('pointerdown',e=>{if(e.isTrusted)gesture={key:c.key,saved:false};});
            for(const evt of ['pointerup','pointercancel','change','blur'])input.addEventListener(evt,()=>{if(gesture?.key===c.key)gesture=null;});
            input.addEventListener('input',e=>setControl(e,c.key,input.value,true));
            return input;
        }
        function select(i){
            cancelHold(getModel());stopAudio();gesture=null;index=i;
            const def=getDef(),m=getModel(),card=el('article','e-lab-card');
            const title=el('div','e-lab-title');title.append(el('h4','',def.title));
            const status=el('span','e-lab-status','尚未完成');status.setAttribute('role','status');title.append(status);
            card.append(title,el('p','e-lab-instruction',def.instruction),el('p','e-lab-goal','完成條件：'+def.goal));
            const predictionBox=el('div','e-lab-prediction'),predButtons=[];
            if(def.prediction){
                predictionBox.append(el('strong','',def.prediction.question));
                for(const opt of def.prediction.options){
                    const b=btn(opt,'e-lab-choice');b.dataset.prediction=opt;b.addEventListener('click',e=>choosePrediction(e,opt));predButtons.push([opt,b]);predictionBox.append(b);
                }
                card.append(predictionBox);
            }
            const layout=el('div','e-lab-layout'), work=el('div','e-lab-work'), stage=el('div','e-lab-stage');
            stage.setAttribute('aria-label','硬體模擬操作區');
            // The train itself is draggable, while the numeric range remains a precise keyboard/touch alternative.
            if(def.controls.some(c=>c.key==='distance')){
                let drag=null;
                const move=e=>{
                    if(!drag||!e.isTrusted||drag.id!==e.pointerId||!active||current?.stage!==stage)return;
                    const p=(e.clientX-drag.left)/drag.width*100+drag.offset;
                    const value=Math.max(5,Math.min(100,5+Math.round(((p-5)/74*95)/5)*5));
                    setControl(e,'distance',value,true);
                };
                stage.addEventListener('pointerdown',e=>{
                    if(!e.isTrusted||!active||current?.stage!==stage||e.button!==0||e.isPrimary===false||drag)return;
                    let track=e.target;
                    while(track&&track!==stage&&track.className!=='e-lab-train-track')track=track.parentElement;
                    if(!track||track===stage)return;
                    const rect=track.getBoundingClientRect();
                    if(!rect.width)return;
                    const train=e.target.className==='e-lab-train';
                    const p=(e.clientX-rect.left)/rect.width*100;
                    drag={id:e.pointerId,left:rect.left,width:rect.width,offset:train?(5+(m.state.distance-5)/95*74)-p:0};
                    gesture={key:'distance',saved:false};
                    e.preventDefault();stage.setPointerCapture?.(e.pointerId);
                    if(!train)move(e);
                });
                stage.addEventListener('pointermove',move);
                const release=(e,cancel=false)=>{
                    if(!drag||drag.id!==e.pointerId||!e.isTrusted)return;
                    if(!cancel)move(e);
                    drag=null;if(current?.stage===stage)gesture=null;
                    if(stage.hasPointerCapture?.(e.pointerId))stage.releasePointerCapture(e.pointerId);
                };
                stage.addEventListener('pointerup',e=>release(e));
                stage.addEventListener('pointercancel',e=>release(e,true));
                stage.addEventListener('lostpointercapture',e=>release(e,true));
            }
            if(def.controls.some(c=>c.key==='target')){
                stage.tabIndex=0;
                stage.setAttribute('aria-label','硬體模擬操作區，可按數字 1 到 8 選擇目標樓層');
                stage.addEventListener('keydown',e=>{
                    if(e.isTrusted&&active&&current?.stage===stage&&/^[1-8]$/.test(e.key)){e.preventDefault();stageSet(e,'target',Number(e.key));}
                });
            }
            const stageRanges=[];
            work.append(stage);
            const distance=def.controls.find(c=>c.key==='distance');
            if(distance){
                const wrap=el('label','e-lab-stage-slider','拖曳列車位置（cm）');
                const input=rangeField(distance,true);stageRanges.push([distance.key,input]);wrap.append(input);work.append(wrap);
            }
            const output=el('dl','e-lab-output');work.append(output);
            const controls=el('div','e-lab-controls'),fields=[];
            for(const c of def.controls){
                if(c.type==='action'){
                    const b=btn(c.label);b.dataset.action=c.key;b.addEventListener('click',e=>execute(e,c.key));controls.append(b);
                }else{
                    const label=el('label','e-lab-control',c.label);
                    if(c.type==='range'){
                        const range=rangeField(c), editor=el('input','e-lab-number');
                        editor.type='number';editor.dataset.controlValue=c.key;editor.min=c.min;editor.max=c.max;editor.step=c.step;
                        editor.setAttribute('aria-label',c.label+' 精確數值');
                        editor.addEventListener('change',e=>{gesture=null;setControl(e,c.key,editor.value);});
                        editor.addEventListener('keydown',e=>{if(e.isTrusted&&e.key==='Enter'){gesture=null;setControl(e,c.key,editor.value);}});
                        label.append(editor,range);fields.push([c,editor],[c,range]);
                    }else{
                        const field=el('select','e-lab-select');field.dataset.control=c.key;
                        c.values.forEach(([v,label])=>{const opt=el('option','',label);opt.value=String(v);field.append(opt);});
                        field.addEventListener('change',e=>{const pair=c.values.find(([v])=>String(v)===field.value);if(pair){gesture=null;setControl(e,c.key,pair[0]);}});
                        label.append(field);fields.push([c,field]);
                    }
                    controls.append(label);
                }
            }
            work.append(controls);
            const feedback=el('p','e-lab-feedback');feedback.setAttribute('role','status');work.append(feedback);
            const actions=el('div','e-lab-actions'),undo=btn('↶ 還原上一步','e-lab-secondary'),reset=btn('重新操作','e-lab-secondary');
            undo.dataset.action='undo';reset.dataset.action='reset';
            undo.addEventListener('click',e=>{
                if(!e.isTrusted||!active||!m.history.length)return;
                stopAudio();gesture=null;const prev=m.history.pop();m.state=prev.state;m.touched=prev.touched;m.trace=prev.trace;m.counter=prev.counter;
                paint();evaluate(m,def);if(!m.done)setFeedback('已還原上一步；請依指定條件繼續。');
            });
            reset.addEventListener('click',e=>{
                if(!e.isTrusted||!active)return;
                stopAudio();gesture=null;cancelHold(m);m.state=clone(def.initial);m.history=[];m.trace=[];m.counter=0;m.done=false;m.touched=false;
                paint();evaluate(m,def);updateNav();
            });
            actions.append(undo,reset);work.append(actions);
            const trace=el('aside','e-lab-trace');
            trace.append(el('h4','','程式設定與執行追蹤'));
            const code=el('div','e-lab-code');
            const latest=el('div','e-lab-latest');
            const history=el('details','e-lab-history'),summary=el('summary','','操作歷程（最近 12 步）'),entries=el('ol','e-lab-entries');
            history.append(summary,entries);trace.append(code,latest,history);layout.append(work,trace);card.append(layout);
            body.replaceChildren(card);
            current={card,status,stage,output,fields,stageRanges,feedback,code,latest,entries,undo,predButtons};
            paint();card.dataset.state=m.done?'done':'pending';status.textContent=m.done?'✓ 本次曾達標':'尚未完成';
            setFeedback(m.done?'本次已有達標紀錄。':'請從指定的第一個操作開始。');
            updateNav();
        }
        function paint(){
            if(!current)return;
            const m=getModel(),def=getDef(),s=m.state;
            renderStage(def,s,current.stage);
            for(const [c,f] of current.fields)f.value=String(s[c.key]);
            for(const [key,f] of current.stageRanges)f.value=String(s[key]);
            for(const [opt,b] of current.predButtons)b.setAttribute('aria-pressed',String(s.prediction===opt));
            current.output.replaceChildren(...def.result(s).map(([name,value])=>{
                const row=el('div','e-lab-metric');row.append(el('dt','',name),el('dd','',display(value)));return row;
            }));
            current.code.replaceChildren(...def.code(s).map(line=>el('div','e-lab-block',line)));
            const last=m.trace.at(-1);
            current.latest.replaceChildren(el('strong','',last?'第 '+last.number+' 步｜'+last.label:'尚未執行操作'));
            if(last){
                current.latest.append(...last.steps.map(step=>el('p','e-lab-step',step)),...last.changed.map(c=>el('p','e-lab-change',c)));
            }
            current.entries.replaceChildren(...[...m.trace].reverse().map(entry=>{
                const li=el('li','e-lab-entry');li.append(el('strong','',entry.number+'. '+entry.label),...entry.steps.map(x=>el('p','',x)),...entry.changed.map(x=>el('p','e-lab-change',x)));return li;
            }));
            current.undo.disabled=!m.history.length;
        }
        select(0);
        return ()=>{
            active=false;gesture=null;models.forEach(cancelHold);stopAudio();container.replaceChildren();
        };
    }
    global.ElevatorLab=Object.freeze({mount});
})(window);
