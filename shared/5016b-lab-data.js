/* 5016B: simulation exercises. These models are not a physical hardware controller. */
(function (global) {
    'use strict';
    const range = (key, label, min, max, step = 1) => ({ key, label, min, max, step, type: 'range' });
    const choice = (key, label, values) => ({ key, label, values, type: 'choice' });
    const action = (key, label, update, trace) => ({ key, label, update, trace, type: 'action' });
    const C = (key, label, values) => choice(key, label, values.map(v => Array.isArray(v) ? v : [v, String(v)]));
    const task = (id, kind, title, instruction, goal, initial, controls, view, result, code, pass, extra = {}) =>
        ({ id, kind, title, instruction, goal, initial, controls, view, result, code, pass, ...extra });
    const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
    const sign = n => n > 0 ? '上升／正轉' : n < 0 ? '下降／反轉' : '停止';
    const speed = C('speed','馬達轉速',[[-200,'−200 反轉'],[0,'0 停止'],[200,'200 正轉']]);
    const duration = range('seconds','等待時間（秒）',1,5);
    const motorRun = action('run','執行轉速與等待',s => ({
        ...s, pos: clamp(s.pos + s.speed / 200 * s.seconds,0,6), actual:s.speed,
        runs:s.runs+1, lastSpeed:s.speed,lastSeconds:s.seconds,
        down:s.down || s.speed===-200
    }),s => ['設定馬達腳位 (2,3) 轉速 = '+s.lastSpeed,'等待 '+s.lastSeconds+' 秒','纜繩位置 = '+s.pos]);
    const motorStop = action('stop','執行停止（0）',s=>({...s,speed:0,actual:0,stops:s.stops+1}),()=>['馬達轉速設為 0','馬達停止']);
    const motorStart = (extra={}) => ({pos:3,speed:0,seconds:1,actual:0,runs:0,stops:0,down:false,lastSpeed:null,lastSeconds:null,...extra});
    const motorMetrics = s=>[['纜繩位置',s.pos+' / 6'],['目前轉速',s.actual],['方向',sign(s.actual)],['設定等待',s.seconds+' 秒'],['上次執行',s.runs?s.lastSpeed+'／'+s.lastSeconds+' 秒':'尚未執行']];
    const motorCode = s=>['設定馬達轉速 '+s.speed,'等待 '+s.seconds+' 秒','設定馬達轉速 0（停止）'];
    const prediction = (question, options, expected) => ({question,options,expected});
    const sensed = s => s.compare === 'le' ? s.distance<=20 : s.distance<20;
    const sensorStart = extra=>({ distance:80,compare:'lt',read:null,near:false,far:false,checks:0,...extra });
    const dist = range('distance','列車距離（cm）',5,100,5);
    const compare = C('compare','判斷運算子',[['lt','<（小於）'],['le','≤（小於或等於）']]);
    const measure = action('measure','讀取距離並判斷',s=>({...s,read:s.distance,checks:s.checks+1,detected:sensed(s),
        near:s.near||s.distance===15&&sensed(s),far:s.far||s.near&&s.distance===40&&!sensed(s),
        boundary:s.distance===20&&!sensed(s)||s.boundary||false}),s=>['超音波讀值 → 距離 = '+s.read,'距離 '+(s.compare==='lt'?'<':'≤')+' 20？'+(s.detected?'是':'否'),s.detected?'顯示：列車進站':'顯示：沒有進站']);
    const sensorMetrics=s=>[['列車距離',s.distance+' cm'],['上次讀值',s.read===null?'尚未讀取':s.read+' cm'],['判斷結果',s.read===null?'尚未判斷':s.detected?'列車進站':'沒有進站']];
    const sensorCode=s=>['距離 ← 超音波測距 (Trig A2, Echo A3)','如果 距離 '+(s.compare==='lt'?'<':'≤')+' 20','　顯示進站；否則顯示未進站'];
    const toneFreq=C('freq','頻率',[ [131,'Do 131 Hz'],[165,'Mi 165 Hz'],[196,'So 196 Hz'] ]);
    const toneCount=range('count','重複次數',1,5);
    const toneMs=range('ms','單次發聲（ms）',100,500,50);
    const toneGap=range('gap','每次間隔（ms）',0,500,100);
    const toneStart=extra=>({freq:165,count:1,ms:150,gap:0,played:[],runs:0,last:null,...extra});
    const toneRun=action('play','執行警示音程式',s=>({...s,played:Array(s.count).fill(s.freq),runs:s.runs+1,last:[s.freq,s.count,s.ms,s.gap]}),s=>['重複 '+s.count+' 次','蜂鳴器 (腳位 8) 播放 '+s.freq+' Hz／'+s.ms+' ms','等待 '+s.gap+' ms'],);
    const toneMetrics=s=>[['音調',s.freq+' Hz'],['重複次數',s.count],['上次發聲',s.played.length? s.played.join('、')+' Hz':'尚未執行'],['單次時間／間隔',s.ms+'／'+s.gap+' ms'],['上次模擬時間',s.last?s.last[1]*(s.last[2]+s.last[3])+' ms':'—']];
    const toneCode=s=>['重複 '+s.count+' 次','　蜂鳴器 (8) 播放 '+s.freq+' Hz '+s.ms+' ms','　等待 '+s.gap+' ms'];
    const toneMatches=(s,f,c,m,g)=>s.last?.join(',')===[f,c,m,g].join(',')&&s.freq===f&&s.count===c&&s.ms===m&&s.gap===g;
    const platformStart=extra=>({distance:80,gate:'up',phase:'idle',target:'up',motor:0,buzz:0,cycles:0,arrived:false,left:false,order:'warn-first',unsafe:false,...extra});
    const order=C('order','事件執行順序',[['warn-first','警示音 → 馬達'],['move-first','馬達 → 警示音']]);
    const platformStep=action('step','執行下一個積木',s=>{
        if(s.phase==='idle') {
            const target=s.distance<20?'down':'up';
            if(target===s.gate)return s;
            return s.order==='warn-first'?{...s,target,phase:'warned',buzz:target==='down'?3:5}:{...s,target,phase:'early',motor:target==='down'?-200:200,unsafe:true,buzz:0};
        }
        if(s.phase==='early')return {...s,phase:'moving',buzz:s.target==='down'?3:5};
        if(s.phase==='warned')return {...s,phase:'moving',motor:s.target==='down'?-200:200};
        return {...s,phase:'idle',gate:s.target,motor:0,cycles:s.cycles+1,arrived:s.arrived||s.target==='down',left:s.left||(s.arrived&&s.target==='up')};
    },s=>s.phase==='warned'?['判斷距離 → '+(s.target==='down'?'進站':'駛離'),'播放警示音 '+s.buzz+' 聲']:s.phase==='early'?['錯誤順序：馬達先啟動']:s.phase==='moving'?['馬達轉速 '+s.motor]:['等待升降完成','馬達轉速 0','柵門'+(s.gate==='down'?'下降':'升起')]);
    const platformMetrics=s=>[['距離',s.distance+' cm'],['柵門',s.gate==='up'?'升起':'下降'],['蜂鳴器',s.buzz?s.buzz+' 聲':'未發聲'],['馬達',s.motor],['流程',({idle:'待機',warned:'已警示',moving:'移動中',early:'錯誤：未警示就移動'})[s.phase]]];
    const platformCode=s=>['重複執行：讀取距離','如果距離 < 20：準備下降；否則準備升起',s.order==='warn-first'?'先播放警示音，再啟動馬達':'先啟動馬達，再播放警示音','等待升降完成；馬達停止'];
    const digits = [
        ['00011000','00111000','01011000','00011000','00011000','00011000','01111110','00000000'],
        ['00111100','01000010','00000010','00001100','00110000','01000000','01111110','00000000'],
        ['00111100','01000010','00000010','00011100','00000010','01000010','00111100','00000000'],
        ['00001100','00011100','00101100','01001100','01111110','00001100','00001100','00000000'],
        ['01111110','01000000','01111100','00000010','00000010','01000010','00111100','00000000'],
        ['00111100','01000000','01111100','01000010','01000010','01000010','00111100','00000000'],
        ['01111110','00000010','00000100','00001000','00010000','00100000','00100000','00000000'],
        ['00111100','01000010','01000010','00111100','01000010','01000010','00111100','00000000']
    ].map(rows=>rows.join('').split('').map(Number));
    const floorOptions=Array.from({length:8},(_,i)=>[i+1,(i+1)+' 樓']);
    const targetFloor=C('target','目標樓層',floorOptions);
    const matrixSet=action('display','執行矩陣顯示',s=>({...s,shown:s.target,cells:digits[s.target-1].slice(),runs:s.runs+1}),s=>['鍵盤事件：選擇 '+s.target+' 樓','目標樓層 ← '+s.target,'矩陣顯示數字 '+s.shown]);
    const matrixStart=extra=>({target:1,shown:null,cells:Array(64).fill(0),runs:0,...extra});
    const matrixTest=action('test','驗證 LED 編碼',s=>({...s,runs:s.runs+1,matched:s.cells.join('')===digits[3].join('')}),s=>['讀取 64 個像素','與數字 4 的編碼比較：'+(s.matched?'一致':'不一致')]);
    const matrixMetrics=s=>[['目標樓層',s.target],['顯示數字',s.shown??'未執行'],['點亮像素',s.cells.filter(Boolean).length],['編碼檢查',s.matched===undefined?'尚未檢查':s.matched?'一致':'不一致']];
    const matrixCode=s=>['當樓層按鍵被選擇','目標樓層 ← '+s.target,'更新 8×8 LED 矩陣（1 點亮，0 熄滅）'];
    const stripStart=extra=>({current:2,target:2,lit:2,map:'floor',steps:0,updated:false,...extra});
    const stripMap=C('map','燈珠編號規則',[['floor','現在樓層'],['offset','現在樓層 − 1']]);
    const stripStep=action('step','執行一輪重複直到',s=>{
        if(s.current===s.target)return s;
        const current=s.current+Math.sign(s.target-s.current);
        return {...s,current,lit:current-(s.map==='floor'?0:1),steps:s.steps+1,updated:true};
    },s=>['現在樓層 '+s.current+'；目標 '+s.target,'更新燈珠編號 '+s.lit,s.current===s.target?'已抵達，離開迴圈':'尚未抵達，繼續迴圈']);
    const stripSet=action('update','執行燈條更新',s=>({...s,lit:s.current-(s.map==='floor'?0:1),updated:true,runs:(s.runs||0)+1}),s=>['燈珠編號 = '+s.lit,'更新對應 LED']);
    const stripMetrics=s=>[['目前樓層',s.current],['目標樓層',s.target],['點亮燈珠（1 起算）',s.lit],['移動輪數',s.steps]];
    const stripCode=s=>['重複直到 現在樓層 = 目標樓層','　目前樓層依方向改變 1','　燈珠編號 ← 現在樓層'+(s.map==='floor'?'':' − 1')];
    const liftStart=extra=>({current:2,target:2,motor:0,steps:0,map:'normal',direction:null,stopped:false,...extra});
    const liftMap=C('map','馬達方向對應',[['normal','正轉上升、反轉下降'],['reverse','正轉下降、反轉上升']]);
    const liftTick=action('tick','執行一輪電梯移動',s=>{
        if(s.current===s.target)return s.motor===0?s:{...s,motor:0,stopped:true};
        const direction=Math.sign(s.target-s.current);
        const motor=direction*200*(s.map==='reverse'?-1:1);
        const current=clamp(s.current+Math.sign(motor),1,8);
        return {...s,current,motor,direction:sign(motor),steps:s.steps+1,stopped:false};
    },s=>s.motor===0?['現在樓層 = 目標樓層','馬達轉速 0']:['比較目前與目標樓層','廣播 '+sign(s.motor),'等待 1 秒，樓層變為 '+s.current]);
    const liftMetrics=s=>[['目前樓層',s.current],['目標樓層',s.target],['馬達轉速',s.motor],['方向',sign(s.motor)],['移動輪數',s.steps]];
    const liftCode=s=>['如果 目標樓層 > 現在樓層：廣播'+(s.map==='normal'?'正轉':'反轉'),'否則如果目標較小：廣播'+(s.map==='normal'?'反轉':'正轉'),'等待並更新樓層；相等時馬達停止'];
    const melodyStart=extra=>({notes:[],ms:100,played:[],runs:0,lastMs:null,...extra});
    const noteAction=(key,label,f)=>action(key,label,s=>s.notes.length>=8?s:{...s,notes:[...s.notes,f],played:[]},()=>['加入音符 '+label]);
    const melodyControls=[noteAction('do','Do（131Hz）',131),noteAction('so','So（196Hz）',196),action('clear','清空音符',s=>({...s,notes:[],played:[]}),()=>['清空音符序列']),toneMs];
    const melodyPlay=action('play','執行抵達音效',s=>s.notes.length?{...s,played:s.notes.slice(),lastMs:s.ms,runs:s.runs+1}:s,s=>s.played.map(n=>'播放 '+n+' Hz '+s.lastMs+' ms，直到播完'));
    const melodyPass=s=>s.played.join(',')==='131,196,131,196'&&s.notes.join(',')==='131,196,131,196'&&s.lastMs===150&&s.ms===150;
    const melodyMetrics=s=>[['音符序列',s.notes.join('、')||'尚未設定'],['每音時間',s.ms+' ms'],['上次播放',s.played.join('、')||'未播放'],['上次發聲總時間',s.played.length*s.lastMs+' ms']];
    const melodyCode=s=>['定義 播放抵達音效',...s.notes.map(n=>'　蜂鳴器 (8) '+n+' Hz '+s.ms+' ms，直到播完')];
    const sysStart=extra=>({current:2,target:2,motor:0,led:2,display:2,buzz:0,steps:0,phase:'idle',sync:'all',arrivals:0,...extra});
    const sync=C('sync','抵達後同步規則',[['all','顯示、燈條、馬達停止、音效'],['no-stop','顯示、燈條、音效（忘記停止）'],['no-led','顯示、停止、音效（忘記燈條）']]);
    const sysStep=action('step','執行主迴圈一輪',s=>{
        if(s.current===s.target){
            if(s.phase!=='moving')return s;
            return {...s,phase:'arrived',motor:s.sync==='no-stop'?s.motor:0,buzz:4,arrivals:s.arrivals+1};
        }
        const d=Math.sign(s.target-s.current), current=s.current+d;
        return {...s,current,motor:d*200,display:current,led:s.sync==='no-led'?s.led:current,buzz:0,steps:s.steps+1,phase:'moving'};
    },s=>s.phase==='arrived'?['目前 = 目標：抵達分支','馬達 '+s.motor,'播放 Do–So–Do–So']:['目前 ≠ 目標：移動分支','馬達 '+s.motor,'更新矩陣 '+s.display+'、燈珠編號 '+s.led]);
    const sysMetrics=s=>[['目前／目標',s.current+'／'+s.target+' 樓'],['矩陣',s.display+' 樓'],['燈珠編號',s.led],['馬達',s.motor],['提示音',s.buzz?s.buzz+' 音符':'無'],['狀態',({idle:'待機',moving:'移動中',arrived:'已抵達'})[s.phase]]];
    const sysCode=s=>['接收樓層按鍵；設定目標','如果目前 ≠ 目標：呼叫馬達，更新矩陣與燈條','如果目前 = 目標：'+(s.sync==='no-stop'?'（漏掉停止）':'馬達停止')+'，播放音效'];
    const systemPass=(s,n)=>s.current===n&&s.target===n&&s.display===n&&s.led===n&&s.motor===0&&s.buzz===4&&s.phase==='arrived';
    const U=(id,kind,title,instruction,goal,initial,controls,view,result,code,pass,extra)=>task(id,kind,title,instruction,goal,initial,controls,view,result,code,pass,extra);
    const tasks = {
     '115-1': {
      1: [
       U('motor-operate','操作','控制纜繩下降並停止','設定轉速 −200、等待 3 秒，執行後按停止。','位置由 3 降至 0，馬達轉速為 0。',motorStart(),[speed,duration,motorRun,motorStop],'motor',motorMetrics,motorCode,s=>s.down&&s.lastSpeed===-200&&s.lastSeconds===3&&s.pos===0&&s.actual===0&&s.stops>0),
       U('motor-predict','預測','預測正轉結果','先選擇執行結果，再執行已設定的 200 轉速、2 秒。','預測正確且位置由 3 上升至 5。',motorStart({speed:200,seconds:2}),[motorRun],'motor',motorMetrics,motorCode,s=>s.verified&&s.pos===5,{prediction:prediction('正轉 200 持續 2 秒，纜繩會怎樣？',['上升到 5','下降到 1','維持 3'],()=> '上升到 5'),verify:'run'}),
       U('motor-debug','除錯','修正錯誤下降時間','目前等待 1 秒。修正為 3 秒再執行，最後停止。','由 3 降至 0，且實際使用 −200、3 秒、停止。',motorStart({speed:-200,seconds:1}),[speed,duration,motorRun,motorStop],'motor',motorMetrics,motorCode,s=>s.lastSpeed===-200&&s.lastSeconds===3&&s.pos===0&&s.actual===0&&s.stops>0)
      ],
      2: [
       U('sensor-operate','操作','觀察列車進站與駛離','拖曳列車距離至 15 cm 並讀值，再移至 40 cm 並讀值。','依序判斷進站、未進站。',sensorStart(),[dist,measure],'sensor',sensorMetrics,sensorCode,s=>s.near&&s.far&&s.read===40&&!s.detected),
       U('sensor-predict','預測','判斷臨界距離','距離固定 20 cm，先預測，再讀取並判斷。','預測與 < 20 的實際分支一致。',sensorStart({distance:20}),[measure],'sensor',sensorMetrics,sensorCode,s=>s.verified&&s.read===20&&!s.detected,{prediction:prediction('20 < 20 成立嗎？',['成立：進站','不成立：未進站'],()=> '不成立：未進站'),verify:'measure'}),
       U('sensor-debug','除錯','修正等於 20 的誤報','程式誤用 ≤。改成 <，先驗證 20 cm 未進站，再驗證 15 cm 進站。','兩次讀值正確，且比較運算子為 <。',sensorStart({compare:'le',distance:20}),[compare,dist,measure],'sensor',sensorMetrics,sensorCode,s=>s.compare==='lt'&&s.boundary&&s.read===15&&s.detected)
      ],
      3: [
       U('tone-operate','操作','設計三聲下降警示','設定 Do 131 Hz、3 聲、單聲 150 ms、每次等待 500 ms，執行。','模擬產生三個正確音符及間隔。',toneStart({freq:165,count:1,ms:100}),[toneFreq,toneCount,toneMs,toneGap,toneRun],'sound',toneMetrics,toneCode,s=>toneMatches(s,131,3,150,500)),
       U('tone-predict','預測','預測重複播放時間','先預測包含每次等待的總時間，再執行。','正確預測 3 次 × (150 + 500) ms。',toneStart({freq:131,count:3,ms:150,gap:500}),[toneRun],'sound',toneMetrics,toneCode,s=>s.verified&&s.played.length===3,{prediction:prediction('總時間是多少？',['450 ms','1500 ms','1950 ms'],()=> '1950 ms'),verify:'play'}),
       U('tone-debug','除錯','修正升起警示音','升起警示應用 Mi 165 Hz、5 聲，每聲 150 ms、間隔 500 ms。修正程式再執行。','實際產生指定五聲。',toneStart({freq:131,count:3,ms:150,gap:500}),[toneFreq,toneCount,toneMs,toneGap,toneRun],'sound',toneMetrics,toneCode,s=>toneMatches(s,165,5,150,500))
      ],
      4: [
       U('platform-operate','操作','完成進站和駛離流程','把列車移到 15 cm，逐步執行警示→升降→停止；再移到 40 cm 重複。','柵門先下降後升起、馬達停止，完成兩次循環。',platformStart(),[dist,platformStep],'platform',platformMetrics,platformCode,s=>s.arrived&&s.left&&s.gate==='up'&&s.motor===0&&s.phase==='idle'&&!s.unsafe),
       U('platform-predict','預測','預測進站第一個輸出','列車距離 15 cm，先預測第一個輸出，再執行一個積木。','預測正確且蜂鳴器先響，馬達還未啟動。',platformStart({distance:15}),[platformStep],'platform',platformMetrics,platformCode,s=>s.verified&&s.phase==='warned'&&s.buzz===3&&s.motor===0,{prediction:prediction('進站判斷成立後應先做什麼？',['警示音','馬達下降','馬達停止'],()=> '警示音'),verify:'step'}),
       U('platform-debug','除錯','修正警示與馬達順序','目前程式會先動馬達。改成先警示，再從進站狀態執行完整流程；若已執行錯誤可還原。','沒有未警示就啟動的情況；柵門下降並停止。',platformStart({distance:15,order:'move-first'}),[order,platformStep],'platform',platformMetrics,platformCode,s=>s.order==='warn-first'&&s.gate==='down'&&s.motor===0&&s.cycles===1&&!s.unsafe)
      ]
     },
     '115-2': {
      1: [
       U('matrix-operate','操作','選擇樓層並顯示數字','在樓層按鍵選 5，再執行 LED 矩陣顯示。','8×8 矩陣顯示 5，目標樓層 = 5。',matrixStart(),[targetFloor,matrixSet],'matrix',matrixMetrics,matrixCode,s=>s.target===5&&s.shown===5&&s.runs>0),
       U('matrix-predict','預測','預測按鍵事件','目標樓層已設定 3，先預測矩陣顯示，再執行。','預測正確並顯示數字 3。',matrixStart({target:3}),[matrixSet],'matrix',matrixMetrics,matrixCode,s=>s.verified&&s.shown===3,{prediction:prediction('執行這次按鍵事件後，矩陣顯示什麼？',['1','3','8'],()=> '3'),verify:'display'}),
       U('matrix-debug','除錯','修正 LED 像素編碼','參考右側正確的數字 4，點選左側錯誤像素（1 亮、0 滅），再驗證。','64 格編碼與數字 4 完全相同。',matrixStart({target:4,shown:4,cells:digits[3].map((v,i)=>i===19?1-v:v)}),[matrixTest],'matrix-edit',matrixMetrics,s=>['第 1～8 列各 8 個像素','像素 1 為亮、0 為滅','驗證 64 格編碼與參考圖一致'],s=>s.matched&&s.cells.join('')===digits[3].join('')&&s.runs>0)
      ],
      2: [
       U('strip-operate','操作','燈條跟隨電梯樓層','選擇 5 樓，每次執行一輪，觀察亮燈依序向上。','現在樓層從 2 到 5，第 5 顆燈珠亮起。',stripStart(),[targetFloor,stripStep],'strip',stripMetrics,stripCode,s=>s.current===5&&s.target===5&&s.lit===5&&s.steps===3),
       U('strip-predict','預測','預測下一顆燈','現在 6 樓、目標 2 樓，先預測執行一輪後的樓層，再執行。','實際移至 5 樓，第 5 顆燈珠亮起。',stripStart({current:6,target:2,lit:6}),[stripStep],'strip',stripMetrics,stripCode,s=>s.verified&&s.current===5&&s.lit===5,{prediction:prediction('執行一輪後，目前樓層是？',['7 樓','5 樓','2 樓'],()=> '5 樓'),verify:'step'}),
       U('strip-debug','除錯','修正樓層／燈珠編號錯一格','現在 4 樓，燈亮在錯誤位置。修正燈珠編號計算後執行更新。','現在 4 樓對應第 4 顆燈珠。',stripStart({current:4,target:4,map:'offset',lit:3}),[stripMap,stripSet],'strip',stripMetrics,stripCode,s=>s.map==='floor'&&s.lit===4&&s.updated)
      ],
      3: [
       U('lift-operate','操作','控制電梯上升與停止','選擇 5 樓，執行逐秒移動；抵達後再執行停止判斷。','由 2 樓到 5 樓，馬達轉速 0。',liftStart(),[targetFloor,liftTick],'lift',liftMetrics,liftCode,s=>s.current===5&&s.target===5&&s.steps===3&&s.stopped&&s.motor===0),
       U('lift-predict','預測','預測下降的馬達方向','目前 5 樓、目標 2 樓，先預測馬達轉速，再執行一輪。','馬達為 −200，移至 4 樓。',liftStart({current:5,target:2}),[liftTick],'lift',liftMetrics,liftCode,s=>s.verified&&s.motor===-200&&s.current===4,{prediction:prediction('馬達轉速應為？',['200','−200','0'],()=> '−200'),verify:'tick'}),
       U('lift-debug','除錯','修正馬達方向顛倒','目標 5 樓，但方向對應設定反了。修正後逐秒移動並停止。','移至 5 樓且轉速 0。',liftStart({target:5,map:'reverse'}),[liftMap,liftTick],'lift',liftMetrics,liftCode,s=>s.map==='normal'&&s.current===5&&s.motor===0&&s.stopped)
      ],
      4: [
       U('melody-operate','操作','編排抵達提示音','依序點 Do、So、Do、So，設定每音 150 ms，再執行。','播放四音序列 131、196、131、196 Hz。',melodyStart(),[...melodyControls,melodyPlay],'melody',melodyMetrics,melodyCode,melodyPass),
       U('melody-predict','預測','預測音效播放總時間','先預測四音，每音 150 ms 的播放總時間，再執行。','實際播放 4 音，總計 600 ms。',melodyStart({notes:[131,196,131,196],ms:150}),[melodyPlay],'melody',melodyMetrics,melodyCode,s=>s.verified&&melodyPass(s),{prediction:prediction('四音的總發聲時間？',['150 ms','600 ms','1200 ms'],()=> '600 ms'),verify:'play'}),
       U('melody-debug','除錯','修正錯誤的抵達音符','目前是 Do、Do、Do、So；清空並重新編排正確旋律，再執行。','音符順序和 150 ms 皆符合目標。',melodyStart({notes:[131,131,131,196],ms:150}),[...melodyControls,melodyPlay],'melody',melodyMetrics,melodyCode,melodyPass)
      ],
      5: [
       U('system-operate','操作','同步控制完整電梯','選 5 樓，逐輪執行主迴圈直到停止及提示音完成。','從 2 到 5 樓，顯示、燈條、馬達、音效全部一致。',sysStart(),[targetFloor,sysStep],'system',sysMetrics,sysCode,s=>systemPass(s,5)&&s.steps===3),
       U('system-predict','預測','預測抵達時的輸出','電梯已移動至目標 4 樓但馬達尚未停止。先預測下一輪，再執行。','正確預測馬達停止並播放提示音。',sysStart({current:4,target:4,motor:200,display:4,led:4,phase:'moving',steps:2}),[sysStep],'system',sysMetrics,sysCode,s=>s.verified&&systemPass(s,4),{prediction:prediction('下一個抵達分支會做什麼？',['繼續上升','停止且發出提示音','清除樓層'],()=> '停止且發出提示音'),verify:'step'}),
       U('system-debug','除錯','修正抵達不停車','選擇正確同步規則（包含停止），再逐輪執行至目標 4 樓。','4 樓顯示、第 4 顆燈珠、轉速 0、四音提示全部正確。',sysStart({target:4,sync:'no-stop'}),[sync,sysStep],'system',sysMetrics,sysCode,s=>s.sync==='all'&&systemPass(s,4))
      ]
     }
    };
    for (const units of Object.values(tasks)) for (const list of Object.values(units)) for (const def of list) {
        if (['motor-operate','platform-operate','lift-operate','system-operate'].includes(def.id)) {
            def.hold=1000;
            def.goal+=' 維持 1 秒。';
        }
    }
    global.ElevatorLabData = Object.freeze({tasks,digits});
})(window);
