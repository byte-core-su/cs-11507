/* Interactive Scratch exercises. Each task has its own state and input history. */
(function (global) {
    'use strict';

    const range = (key, label, min, max, step = 1) => ({ key, label, min, max, step });
    const button = (key, label, action) => ({ key, label, action });
    const sprite = (icon, x, y = 50, extra = {}) => ({ icon, x, y, ...extra });
    const stageX = x => Math.max(5, Math.min(95, 5 + (x + 240) / 480 * 90));
    const stageY = y => Math.max(12, Math.min(88, (180 - y) / 360 * 100));
    const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
    const task = (title, instruction, target, initial, controls, result, scene, complete, hold = 0) =>
        ({ title, instruction, target, initial, controls, result, scene, complete, hold });

    function walk(s) {
        const x = s.x + s.direction * 10;
        return { ...s, x: Math.max(-230, Math.min(230, x)), direction: Math.abs(x) >= 230 ? -s.direction : s.direction, steps: s.steps + 1 };
    }

    function raceStep(s) {
        if (s.x >= 220) return s;
        return { ...s, x: Math.min(220, s.x + randomInt(5, 20)), steps: s.steps + 1 };
    }

    const hit = s => ({ ...s, score: s.score + (s.aim === 60 ? 1 : 0), misses: s.misses + (s.aim === 60 ? 0 : 1), shots: s.shots + 1 });
    const clone = s => s.clones.length >= 8 ? s : { ...s, clones: [...s.clones, randomInt(-130, 130)], created: s.created + 1 };
    const remove = s => !s.clones.length ? s : { ...s, clones: s.clones.slice(0, -1), removed: s.removed + 1 };
    const arrival = index => s => s.ranks[index] || s.ranks.filter(Boolean).length >= s.goal ? s : {
        ...s, ranks: s.ranks.map((value, i) => i === index ? s.ranks.filter(Boolean).length + 1 : value)
    };
    const animals = ['🐎', '🐘', '🦒'];
    const animalControls = animals.map((icon, i) => button(`arrive-${i}`, `${icon} 動物 ${i + 1} 抵達`, arrival(i)));
    const animalScene = s => ({ theme: 'track', finish: true, sprites: animals.map((icon, i) => sprite(icon, s.ranks[i] ? 88 : 10, 26 + i * 24, { label: s.ranks[i] ? `第 ${s.ranks[i]} 名` : '' })) });
    const animalResult = s => [['抵達數', s.ranks.filter(Boolean).length], ['終止條件', s.goal], ['程式狀態', s.ranks.filter(Boolean).length >= s.goal ? '停止' : '等待抵達']];
    const feed = s => s.food !== null ? s : { ...s, food: 20, dropped: true };
    const fall = s => s.food === null ? s : { ...s, food: s.food - 5 };
    const feedFish = s => {
        if (s.food === null) return s;
        const y = s.food - 5;
        return y <= 0 ? { ...s, food: null, size: s.size + 10, eaten: s.eaten + 1 } : { ...s, food: y };
    };
    const fishScene = s => ({ theme: 'water', sprites: [sprite('🐠', 50, stageY(0), { scale: s.size / 100 }), ...(s.food === null ? [] : [sprite('🟤', 50, stageY(s.food), { scale: .45 })])] });
    const targetShot = s => {
        if (s.target === 'monster') return { ...s, score: s.score + 1, hits: s.hits + 1 };
        if (s.target === 'villager') return { ...s, score: s.score - 1, penalties: s.penalties + 1, hitThenPenalty: s.hits > 0 };
        return { ...s, misses: s.misses + 1 };
    };
    const targets = [button('aim-monster', '瞄準魔鬼', s => ({ ...s, target: 'monster' })), button('aim-villager', '瞄準村民', s => ({ ...s, target: 'villager' })), button('shoot', '發射', targetShot)];
    const targetScene = s => ({ theme: 'night', sprites: [sprite('👾', 28, 50, { label: '魔鬼', selected: s.target === 'monster' }), sprite('🧑', 72, 50, { label: '村民', selected: s.target === 'villager' })] });
    const targetResult = s => [['準心位置', s.target === 'monster' ? '魔鬼' : s.target === 'villager' ? '村民' : '空白'], ['命中魔鬼', s.hits], ['誤擊村民', s.penalties], ['目前分數', s.score]];

    const tasks = {
        1: [
            task('移動距離與重複次數', '調整「重複次數」和「每次移動」，觀察小狗最後的位置。', '重複 10 次，每次移動 10 點，總移動 100 點，x = −90；維持 1 秒。',
                { count: 4, step: 5 }, [range('count', '重複次數', 1, 15), range('step', '每次移動（點）', 1, 20)],
                s => [['總移動', s.count * s.step], ['最後 x', -190 + s.count * s.step], ['造型切換次數', s.count]],
                s => ({ theme: 'grass', sprites: [sprite('🐕', stageX(-190), 57, { ghost: true, label: '起點' }), sprite(s.count % 2 ? '🐕' : '🐕‍🦺', stageX(-190 + s.count * s.step), 57, { label: `x = ${-190 + s.count * s.step}` })] }),
                s => s.count === 10 && s.step === 10, 1000),
            task('碰邊反彈', '按「移動一步」讓小狗向右碰到邊界，再按一次，觀察方向和位置。', '先到 x = 230 並轉向左，再移回 x = 220。',
                { x: 220, direction: 1, steps: 0 }, [button('walk', '移動一步（10 點）', walk)],
                s => [['x 座標', s.x], ['面向', s.direction === 1 ? '右（90°）' : '左（−90°）'], ['移動次數', s.steps]],
                s => ({ theme: 'grass', sprites: [sprite('🐕', stageX(s.x), 57, { flip: s.direction === 1 })] }),
                s => s.steps === 2 && s.x === 220 && s.direction === -1)
        ],
        2: [
            task('設定隨機步數', '調整隨機取數的最小值與最大值，再按「取一次隨機數」。', '設定 5 到 20，實際取出範圍內的步數。',
                { min: 1, max: 10, sample: null }, [range('min', '最小值', 1, 5), range('max', '最大值', 10, 25), button('sample', '取一次隨機數', s => ({ ...s, sample: randomInt(s.min, s.max), sampledMin: s.min, sampledMax: s.max, samples: (s.samples || 0) + 1 }))],
                s => [['取數範圍', `${s.min}～${s.max}`], ['本次步數', s.sampledMin === s.min && s.sampledMax === s.max ? s.sample : '待取數']],
                s => ({ theme: 'track', sprites: [sprite('🐎', 10 + (s.sampledMin === s.min && s.sampledMax === s.max ? s.sample : 0) * 2, 55)] }),
                s => s.min === 5 && s.max === 20 && s.sampledMin === 5 && s.sampledMax === 20),
            task('重複直到終點', '反覆按「賽馬前進」，讓每一步以 5～20 點隨機距離前進，觀察終止條件。', '抵達終點 x = 220 時停止。',
                { x: 170, steps: 0 }, [button('race', '賽馬前進', raceStep)],
                s => [['x 座標', s.x], ['移動次數', s.steps], ['程式狀態', s.x >= 220 ? '停止' : '繼續跑']],
                s => ({ theme: 'track', finish: true, sprites: [sprite('🐎', stageX(s.x), 55)] }), s => s.x >= 220)
        ],
        3: [
            task('移動方向與步數', '調整魚的面向與步數，觀察從原點移動後的位置。', '面朝 45°，移動 20 點，維持 1 秒。',
                { direction: 90, step: 5 }, [range('direction', '面朝方向（°）', 0, 180, 15), range('step', '移動步數', 5, 40, 5)],
                s => [['方向', `${s.direction}°`], ['x', (Math.sin(s.direction * Math.PI / 180) * s.step).toFixed(1)], ['y', (Math.cos(s.direction * Math.PI / 180) * s.step).toFixed(1)]],
                s => ({ theme: 'water', sprites: [sprite('🐟', 50 + Math.sin(s.direction * Math.PI / 180) * s.step, 50 - Math.cos(s.direction * Math.PI / 180) * s.step, { rotate: s.direction - 90 })] }),
                s => s.direction === 45 && s.step === 20, 1000),
            task('如果碰到滑鼠', '移動滑鼠位置拉桿到螃蟹所在的 60，再移開到 20 以下，觀察問候消失。', '先出現「你好」，移開後顯示「未碰到」。',
                { mouse: 10, greeted: false }, [{ ...range('mouse', '滑鼠位置', 0, 100, 5), update: (s, value) => ({ ...s, mouse: value, greeted: s.greeted || value === 60 }) }],
                s => [['滑鼠位置', s.mouse], ['碰到滑鼠', s.mouse === 60 ? '是' : '否'], ['角色輸出', s.mouse === 60 ? '你好！' : '未碰到']],
                s => ({ theme: 'water', sprites: [sprite('🦀', 60, 55, { label: s.mouse === 60 ? '你好！' : '位置 60' }), sprite('↖', s.mouse, 72)] }),
                s => s.greeted && s.mouse <= 20)
        ],
        4: [
            task('碰到目標且按下滑鼠', '把瞄準位置調到魔鬼所在的 60，再按「發射」。', '兩個條件同時成立，分數從 0 增加到 1。',
                { aim: 10, score: 0, misses: 0, shots: 0 }, [range('aim', '瞄準位置', 0, 100, 5), button('shoot', '發射', hit)],
                s => [['碰到魔鬼', s.aim === 60 ? '是' : '否'], ['發射次數', s.shots], ['分數', s.score]],
                s => ({ theme: 'night', sprites: [sprite('👾', 60, 48, { selected: s.aim === 60 }), sprite('＋', s.aim, 48)] }), s => s.score >= 1),
            task('比較命中與未命中', '先瞄準空白位置並發射一次，再瞄準 60 並發射。', '先未命中且不加分，再命中使分數增加。',
                { aim: 10, score: 0, misses: 0, shots: 0, missThenHit: false }, [range('aim', '瞄準位置', 0, 100, 5), button('shoot', '發射', s => ({ ...hit(s), missThenHit: s.missThenHit || (s.misses > 0 && s.score === 0 && s.aim === 60) }))],
                s => [['未命中次數', s.misses], ['命中次數／分數', s.score], ['最近瞄準', s.aim === 60 ? '魔鬼' : '空白']],
                s => ({ theme: 'night', sprites: [sprite('👾', 60, 48, { selected: s.aim === 60 }), sprite('＋', s.aim, 48)] }), s => s.missThenHit)
        ],
        5: [
            task('建立分身', '按「建立分身」產生企鵝，觀察每個分身的隨機高度。', '舞台上有 3 個分身，維持 1 秒。',
                { clones: [], created: 0, removed: 0 }, [button('clone', '建立分身', clone), button('remove', '刪除一個分身', remove)],
                s => [['分身數', s.clones.length], ['分身 y 座標', s.clones.length ? s.clones.join('、') : '—']],
                s => ({ theme: 'ice', sprites: [sprite('🐧', 10, 50, { label: '原角色' }), ...s.clones.map((y, i) => sprite('🐧', 25 + i * 9, stageY(y)))] }), s => s.clones.length === 3, 1000),
            task('刪除分身', '先建立一個企鵝分身，再按「刪除一個分身」，觀察原角色保留。', '曾經建立分身，刪除後分身數回到 0。',
                { clones: [], created: 0, removed: 0 }, [button('clone', '建立分身', clone), button('remove', '刪除一個分身', remove)],
                s => [['建立次數', s.created], ['刪除次數', s.removed], ['目前分身數', s.clones.length]],
                s => ({ theme: 'ice', sprites: [sprite('🐧', 10, 50, { label: '原角色' }), ...s.clones.map((y, i) => sprite('🐧', 25 + i * 9, stageY(y)))] }), s => s.created > 0 && s.removed > 0 && s.clones.length === 0)
        ],
        6: [
            task('變數記錄名次', '任選三隻動物抵達終點的順序，觀察每隻動物的名次與累計數。', '三隻不同動物都抵達，名次為 1、2、3。',
                { ranks: [0, 0, 0], goal: 3 }, animalControls, animalResult, animalScene, s => s.ranks.every(Boolean)),
            task('自訂終止條件', '先把抵達目標調到 2，再讓兩隻動物抵達終點。', '抵達數等於 2，程式停止，第三隻尚未抵達。',
                { ranks: [0, 0, 0], goal: 3 }, [{ ...range('goal', '抵達目標數', 1, 3), update: (s, goal) => ({ ...s, goal, ranks: [0, 0, 0] }) }, ...animalControls],
                animalResult, animalScene, s => s.goal === 2 && s.ranks.filter(Boolean).length === 2)
        ],
        7: [
            task('飼料的下落', '按「投放飼料」，再連續按「下落一步」，觀察 y 座標減少。', '從 y = 20 下降到 y = 5，維持 1 秒。',
                { food: null, dropped: false, size: 100 }, [button('feed', '投放飼料', feed), button('fall', '下落一步（−5）', s => s.food === null || s.food <= -160 ? s : fall(s))],
                s => [['飼料 y', s.food === null ? '未投放' : s.food], ['移動方向', '向下（y 減少）']], fishScene, s => s.dropped && s.food === 5, 1000),
            task('碰到食物，魚長大', '先投放飼料，再按下落一步直到飼料碰到魚（y = 0）。', '飼料消失，魚的尺寸從 100% 變成 110%。',
                { food: null, dropped: false, size: 100, eaten: 0 }, [button('feed', '投放飼料', feed), button('fall', '下落一步（−5）', feedFish)],
                s => [['飼料 y', s.food === null ? '無飼料' : s.food], ['吃到次數', s.eaten], ['魚的尺寸', `${s.size}%`]], fishScene, s => s.eaten === 1 && s.food === null && s.size === 110)
        ],
        8: [
            task('瞄準與命中', '先按「瞄準魔鬼」，再按「發射」，觀察準心與分數。', '命中魔鬼一次，分數增加為 1。',
                { target: 'none', score: 0, hits: 0, penalties: 0, misses: 0 }, targets, targetResult, targetScene, s => s.hits === 1 && s.score === 1),
            task('計分與扣分', '先命中魔鬼一次，再瞄準村民並發射，觀察不同目標的計分結果。', '先加 1 分，再扣 1 分，最後分數為 0。',
                { target: 'none', score: 0, hits: 0, penalties: 0, misses: 0 }, targets, targetResult, targetScene, s => s.hitThenPenalty && s.hits === 1 && s.penalties === 1 && s.score === 0)
        ]
    };

    // Additional experiments correspond to the original lesson's key blocks.
    const motionResult = s => [['x 座標', s.x], ['造型', s.costume ? '第 2 個' : '第 1 個'], ['輪數', s.steps]];
    const twoRoleScene = (icon, theme) => s => ({ theme, sprites: [sprite(icon, stageX(-190), stageY(-70), { label: '原角色' }), ...(s.copied ? [sprite(icon, stageX(-190), stageY(s.y), { label: '複製角色' })] : [])] });
    const addedTasks = {
        1: [
            task('移動與造型切換比較', '先按「只移動」一次，再按「移動並換造型」一次，比較角色造型。', 'x 由 −190 移至 −170，先保留原造型，再切成第 2 個。',
                { x: -190, costume: 0, steps: 0, movedOnly: false, switched: false },
                [button('move', '只移動 10 點', s => ({ ...s, x: s.x + 10, steps: s.steps + 1, movedOnly: true })), button('costume', '移動 10 點並換造型', s => ({ ...s, x: s.x + 10, steps: s.steps + 1, costume: 1 - s.costume, switched: s.movedOnly }))],
                motionResult, s => ({ theme: 'grass', sprites: [sprite(s.costume ? '🐕‍🦺' : '🐕', stageX(s.x), 60)] }), s => s.switched && s.costume === 1 && s.steps === 2 && s.x === -170),
            task('設定迴轉方式', '先按「自由旋轉」觀察小狗面向 −90° 時的翻轉，再改為「左右」，觀察保持直立。', '曾觀察自由旋轉，最後使用左右迴轉，角色朝左且沒有倒立。',
                { mode: '待選擇', sawFree: false }, [button('free', '自由旋轉', s => ({ ...s, mode: '自由旋轉', sawFree: true })), button('left-right', '左右迴轉', s => ({ ...s, mode: '左右' }))],
                s => [['面向', '−90°'], ['旋轉方式', s.mode], ['畫面', s.mode === '自由旋轉' ? '翻轉' : s.mode === '左右' ? '保持直立' : '等待設定']],
                s => ({ theme: 'grass', sprites: [sprite('🐕', 50, 60, { rotate: s.mode === '自由旋轉' ? 180 : 0, flip: s.mode === '左右' })] }), s => s.sawFree && s.mode === '左右'),
            task('複製角色與起點', '先按「複製小狗」，讓兩隻重疊；再調新角色 y 到 30，使牠們分開。', '兩個角色保持相同 x = −190，y 分別為 −70、30，維持 1 秒。',
                { copied: false, y: -70 }, [button('copy', '複製小狗', s => ({ ...s, copied: true, y: -70 })), {...range('y', '新小狗起點 y', -70, 90, 20), update: (s, y) => s.copied ? { ...s, y } : s}],
                s => [['角色數量', s.copied ? 2 : 1], ['原角色 y', -70], ['新角色 y', s.copied ? s.y : '—']], twoRoleScene('🐕', 'grass'), s => s.copied && s.y === 30, 1000)
        ],
        2: [
            task('讓多匹馬排隊起跑', '複製兩匹馬後，分別設定第 2 匹 y = 60、第 3 匹 y = −60，讓三匹馬共用 x 起點。', '三匹馬在 x = −200、y = 0／60／−60 的三條跑道上。',
                { copies: 0, y2: 0, y3: 0 }, [button('copy', '複製一匹馬', s => ({ ...s, copies: Math.min(2, s.copies + 1) })), range('y2', '第 2 匹 y', -80, 80, 20), range('y3', '第 3 匹 y', -80, 80, 20)],
                s => [['角色數', s.copies + 1], ['共同 x', -200], ['第 2 匹 y', s.y2], ['第 3 匹 y', s.y3]],
                s => ({ theme: 'track', finish: true, sprites: [sprite('🐎', stageX(-200), stageY(0)), ...(s.copies >= 1 ? [sprite('🐎', stageX(-200), stageY(s.y2))] : []), ...(s.copies >= 2 ? [sprite('🐎', stageX(-200), stageY(s.y3))] : [])] }), s => s.copies === 2 && s.y2 === 60 && s.y3 === -60),
            task('停止全部程式', '讓 A 馬前進到終點後，再按 B 馬前進，觀察「停止全部」是否阻止 B 移動。', 'A 到達 x = 220，B 仍停在 180，顯示停止後的操作被阻止。',
                { a: 190, b: 180, stopped: false, blocked: false },
                [button('a', 'A 馬前進 10 點', s => s.stopped ? s : { ...s, a: Math.min(220, s.a + 10), stopped: s.a + 10 >= 220 }), button('b', 'B 馬前進 10 點', s => s.stopped ? { ...s, blocked: true } : { ...s, b: Math.min(220, s.b + 10), stopped: s.b + 10 >= 220 })],
                s => [['A 馬 x', s.a], ['B 馬 x', s.b], ['程式', s.stopped ? '停止全部' : '進行中'], ['後續移動', s.blocked ? '已阻止' : '—']],
                s => ({ theme: 'track', finish: true, sprites: [sprite('🐎', stageX(s.a), 33, { label: 'A' }), sprite('🐎', stageX(s.b), 70, { label: 'B' })] }), s => s.a === 220 && s.b === 180 && s.blocked)
        ],
        3: [
            task('逐輪右轉特定角度', '讓魚面朝 90° 開始，每次按右轉 30°，觀察方向逐步改變。', '右轉三次，累計 90°，魚面朝 180°（下方）。',
                { direction: 90, turns: 0 }, [button('turn', '右轉 30°', s => s.turns >= 3 ? s : { direction: s.direction + 30, turns: s.turns + 1 })],
                s => [['右轉次數', s.turns], ['累計轉角', s.turns * 30 + '°'], ['面朝方向', s.direction + '°']], s => ({ theme: 'water', sprites: [sprite('🐟', 50, 50, { rotate: s.direction - 90 })] }), s => s.turns === 3 && s.direction === 180),
            task('隨機等待的範圍', '把最小值設定 1 秒、最大值設定 3 秒，連續取樣三次，觀察每輪等待可能不同。', '在 1～3 秒範圍內完成三次取樣；結果相同也可能是正常的隨機結果。',
                { min: 2, max: 5, samples: [] },
                [{...range('min', '最短等待（秒）', 1, 2), update: (s, min) => ({ ...s, min, samples: [] })}, {...range('max', '最長等待（秒）', 3, 5), update: (s, max) => ({ ...s, max, samples: [] })}, button('sample', '取樣一次等待秒數', s => ({ ...s, samples: [...s.samples.slice(-2), randomInt(s.min, s.max)] }))],
                s => [['取樣範圍', `${s.min}～${s.max} 秒`], ['最近三次', s.samples.join('、') || '尚未取樣']], s => ({ theme: 'water', sprites: [sprite('🐠', 50, 50, { label: s.samples.length ? `等待 ${s.samples.at(-1)} 秒` : '待取樣' })] }), s => s.min === 1 && s.max === 3 && s.samples.length === 3)
        ],
        4: [
            task('隨機定位目標', '設定 x 範圍 −80 到 80，再按「隨機定位」三次，觀察目標的位置紀錄。', '取樣三次，x 均在指定範圍；位置偶爾重複是正常的。',
                { span: 40, samples: [] }, [{...range('span', 'x 最大絕對值', 40, 120, 40), update: (s, span) => ({ ...s, span, samples: [] })}, button('sample', '目標隨機定位', s => ({ ...s, samples: [...s.samples.slice(-2), randomInt(-s.span, s.span)] }))],
                s => [['x 範圍', `−${s.span}～${s.span}`], ['位置紀錄', s.samples.join('、') || '—']], s => ({ theme: 'night', sprites: [sprite('👾', stageX(s.samples.at(-1) || 0), 48)] }), s => s.span === 80 && s.samples.length === 3),
            task('超出畫面後重設位置', '讓子彈由 x = 200 每次增加 10；超過 220 後觀察隱藏與重設，再按「顯示」。', '先觸發 x > 220，子彈隱藏且 x 回到 0，再顯示。',
                { x: 200, hidden: false, reset: false, shown: false }, [button('move', 'x 改變 10', s => s.hidden ? s : s.x + 10 > 220 ? { ...s, x: 0, hidden: true, reset: true } : { ...s, x: s.x + 10 }), button('show', '顯示子彈', s => s.hidden ? { ...s, hidden: false, shown: true } : s)],
                s => [['x', s.x], ['顯示狀態', s.hidden ? '隱藏' : '顯示'], ['超出後重設', s.reset ? '已觸發' : '未觸發']], s => ({ theme: 'night', sprites: s.hidden ? [] : [sprite('●', stageX(s.x), 50)] }), s => s.reset && s.shown && !s.hidden && s.x === 0)
        ],
        5: [
            task('分身產生後執行初始化', '選擇分身的 y 隨機範圍為 −80 到 80，再建立三個分身，觀察各自的高度。', '三個分身都經過「當分身產生」的定位步驟，y 介於 −80 與 80。',
                { span: 40, positions: [] }, [{...range('span', '隨機高度的範圍', 40, 120, 40), update: (s, span) => ({ ...s, span, positions: [] })}, button('born', '建立分身並初始化', s => s.positions.length >= 3 ? s : { ...s, positions: [...s.positions, randomInt(-s.span, s.span)] })],
                s => [['分身數', s.positions.length], ['各分身 y', s.positions.join('、') || '—']], s => ({ theme: 'ice', sprites: [sprite('🐧', 10, 50, { label: '原角色' }), ...s.positions.map((y,i) => sprite('🐧', 30 + i * 22, stageY(y)))] }), s => s.span === 80 && s.positions.length === 3),
            task('重複直到碰到滑鼠', '分身從 x = −30 開始，每次前進 10 點，滑鼠固定在 0；按三次觀察何時刪除分身。', '前兩輪分身保留，第三輪碰到鼠標後分身刪除，原角色仍在。',
                { x: -30, alive: true, steps: 0 }, [button('step', '分身移動 10 點', s => s.alive ? { x: s.x + 10, alive: s.x + 10 !== 0, steps: s.steps + 1 } : s)],
                s => [['分身 x', s.x], ['移動輪數', s.steps], ['分身', s.alive ? '存在' : '刪除'], ['原角色', '保留']], s => ({ theme: 'ice', sprites: [sprite('🐧', 15, 65, { label: '原角色' }), sprite('↖', 50, 55), ...(s.alive ? [sprite('🐧', 50 + s.x, 55)] : [])] }), s => !s.alive && s.steps === 3),
            task('觀察分身數量上限', '在縮小畫面的計數模型中，把已有分身調到 299，再連按兩次「建立分身」。', '第 1 次增加至 300，第 2 次不再建立；顯示 Scratch 教材中的 300 分身上限。',
                { existing: 295, count: 295, accepted: 0, rejected: 0 }, [{...range('existing', '假設已有分身', 295, 299), update: (s, existing) => ({ existing, count: existing, accepted: 0, rejected: 0 })}, button('create', '建立一個分身', s => s.count >= 300 ? { ...s, rejected: s.rejected + 1 } : { ...s, count: s.count + 1, accepted: s.accepted + 1 })],
                s => [['已有分身', s.count], ['成功建立次數', s.accepted], ['超限拒絕次數', s.rejected]], s => ({ theme: 'ice', sprites: [sprite('🐧', 35, 50), sprite('🐧', 50, 50, { label: `${s.count} 個分身（計數模型）` }), sprite('🐧', 65, 50)] }), s => s.existing === 299 && s.count === 300 && s.accepted === 1 && s.rejected >= 1)
        ],
        6: [
            task('複製程式模組', '先將動物 A 的「移動 5 點」模組複製給 B、C，再按執行。', '三隻動物都具有相同的模組，從 x = −200 移到 −195。',
                { copies: [true,false,false], positions: [-200,-200,-200], ran: false }, [button('copy-b', '複製模組給 B', s => ({ ...s, copies: [true,true,s.copies[2]] })), button('copy-c', '複製模組給 C', s => ({ ...s, copies: [true,s.copies[1],true] })), button('run', '執行一輪模組', s => ({ ...s, positions: s.positions.map((x,i) => x + (s.copies[i] ? 5 : 0)), ran: true }))],
                s => [['具備模組', s.copies.filter(Boolean).length], ['A／B／C 的 x', s.positions.join('／')]], s => ({ theme: 'track', sprites: animals.map((icon,i) => sprite(icon, stageX(s.positions[i]), 25 + i * 25, { label: s.copies[i] ? '有模組' : '無模組' })) }), s => s.ran && s.copies.every(Boolean) && s.positions.every(x => x === -195)),
            task('事件啟動與歸零', '先按綠旗把前一輪名次歸零，再按「空白鍵事件」，最後讓動物抵達。', '舊名次 2 歸零，事件啟動後新名次變成 1。',
                { rank: 2, started: false, reset: false },
                [button('flag', '綠旗：名次設為 0', s => ({ rank: 0, started: false, reset: true })), button('space', '空白鍵事件：開始', s => s.reset ? { ...s, started: true } : s), button('arrive', '動物抵達終點', s => s.started ? { ...s, rank: s.rank + 1 } : s)],
                s => [['名次變數', s.rank], ['已初始化', s.reset ? '是' : '否'], ['空白鍵事件', s.started ? '已啟動' : '未啟動']], s => ({ theme: 'track', finish: true, sprites: [sprite('🐘', s.started && s.rank > 0 ? 88 : 12, 50)] }), s => s.reset && s.started && s.rank === 1)
        ],
        7: [
            task('定位到滑鼠再投放飼料', '把鼠標的 x 位置調成 −60、y 位置調成 40，再按「投放」。', '飼料定位到（−60, 40），而非固定在原點。',
                { x: 0, y: 0, food: null },
                [range('x', '鼠標 x', -100, 100, 20), range('y', '鼠標 y', 0, 100, 20), button('drop', '滑鼠點擊：投放', s => ({ ...s, food: [s.x,s.y] }))],
                s => [['鼠標', `(${s.x}, ${s.y})`], ['飼料座標', s.food ? `(${s.food.join(', ')})` : '未投放']], s => ({ theme: 'water', sprites: [sprite('↖', stageX(s.x), stageY(s.y)), ...(s.food ? [sprite('🟤', stageX(s.food[0]), stageY(s.food[1]), {scale: .6})] : [])] }), s => s.x === -60 && s.y === 40 && s.food?.[0] === -60 && s.food?.[1] === 40),
            task('分身與隨機魚種', '把造型上限定成 4，建立三個分身，觀察每隻魚隨機取得的造型。', '存在三個魚分身，造型編號在 1～4，重複造型也算合理。',
                { max: 2, styles: [] }, [{...range('max', '可選造型數', 2, 4), update: (s, max) => ({ ...s, max, styles: [] })}, button('clone', '建立魚分身並取隨機造型', s => s.styles.length >= 3 ? s : { ...s, styles: [...s.styles, randomInt(1,s.max)] })],
                s => [['魚分身數', s.styles.length], ['每隻魚的造型編號', s.styles.join('、') || '—']], s => ({ theme: 'water', sprites: s.styles.map((style,i) => sprite(['🐟','🐠','🐡','🐙'][style-1], 20 + 30 * i, 50)) }), s => s.max === 4 && s.styles.length === 3)
        ],
        8: [
            task('準心跟隨鼠標與發射造型', '調整鼠標到 x = 60 並按「按下滑鼠」，再按「放開滑鼠」，觀察準心造型。', '準心位於 60，曾切換發射造型，放開後回到瞄準造型。',
                { mouse: 10, pressed: false, fired: false }, [range('mouse', '鼠標位置', 0, 100, 5), button('press', '按下滑鼠', s => ({ ...s, pressed: true, fired: s.fired || s.mouse === 60 })), button('release', '放開滑鼠', s => ({ ...s, pressed: false }))],
                s => [['鼠標位置', s.mouse], ['準心位置', s.mouse], ['造型', s.pressed ? '發射' : '瞄準']], s => ({ theme: 'night', sprites: [sprite(s.pressed ? '✸' : '＋', s.mouse, 50)] }), s => s.mouse === 60 && s.fired && !s.pressed),
            task('移動目標退出再返回', '先連按兩次「x 改變 5」，使目標超出 220，觀察隱藏及 x = −220，最後按「顯示」。', '角色從 x = 215 移到 220，下一輪重設為 −220，並再次顯示。',
                { x: 215, hidden: false, reset: false, shown: false }, [button('move', 'x 改變 5 點', s => s.hidden ? s : s.x + 5 > 220 ? { ...s, x: -220, hidden: true, reset: true } : { ...s, x: s.x + 5 }), button('show', '等待後顯示', s => s.hidden ? { ...s, hidden: false, shown: true } : s)],
                s => [['x 座標', s.x], ['目標', s.hidden ? '隱藏' : '顯示'], ['重設位置', s.reset ? '已重設' : '未重設']], s => ({ theme: 'night', sprites: s.hidden ? [] : [sprite('👾', stageX(s.x), 50)] }), s => s.reset && s.shown && s.x === -220 && !s.hidden)
        ]
    };
    for (const [unit, extra] of Object.entries(addedTasks)) tasks[unit].push(...extra);

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function paintScene(container, scene) {
        container.className = `scratch-stage scratch-stage--${scene.theme}`;
        const parts = [];
        if (scene.finish) parts.push(element('span', 'scratch-finish', '終點'));
        for (const item of scene.sprites) {
            const node = element('span', `scratch-sprite${item.selected ? ' is-selected' : ''}${item.ghost ? ' is-ghost' : ''}`);
            node.style.left = `${Math.max(5, Math.min(95, item.x))}%`;
            node.style.top = `${Math.max(12, Math.min(88, item.y))}%`;
            const icon = element('span', 'scratch-sprite-icon', item.icon);
            icon.style.transform = `scale(${item.scale || 1}) scaleX(${item.flip ? -1 : 1}) rotate(${item.rotate || 0}deg)`;
            node.append(icon);
            if (item.label) node.append(element('small', '', item.label));
            parts.push(node);
        }
        container.replaceChildren(...parts);
    }

    function mountTask(container, definition, index, onChange) {
        let state, done, timer;
        const card = element('article', 'scratch-task');
        card.dataset.task = String(index + 1);
        card.tabIndex = -1;
        const header = element('div', 'scratch-task-header');
        const status = element('span', 'scratch-task-status');
        status.setAttribute('role', 'status');
        header.append(element('h4', '', `任務 ${index + 1} · ${definition.title}`), status);
        const goal = element('p', 'scratch-task-goal', `完成條件：${definition.target}`);
        const stage = element('div', 'scratch-stage');
        stage.setAttribute('aria-hidden', 'true');
        const output = element('dl', 'scratch-task-output');
        const controls = element('div', 'scratch-task-controls');
        const reset = element('button', 'scratch-task-reset', '重新操作');
        reset.type = 'button';
        const inputs = new Map();

        function cancelTimer() {
            clearTimeout(timer);
            timer = null;
        }

        function showStatus(holding = false) {
            card.dataset.state = done ? 'done' : holding ? 'holding' : 'pending';
            status.textContent = done ? '✓ 已完成' : holding ? '達標，請停住 1 秒' : '尚未完成';
        }

        function paint() {
            paintScene(stage, definition.scene(state));
            output.replaceChildren(...definition.result(state).map(([name, value]) => {
                const metric = element('div', 'scratch-metric');
                metric.append(element('dt', '', name), element('dd', '', value ?? '—'));
                return metric;
            }));
            for (const [key, input] of inputs) {
                input.field.value = state[key];
                input.value.textContent = state[key];
            }
        }

        function complete() {
            done = true;
            cancelTimer();
            showStatus();
            onChange();
        }

        function apply(event, next) {
            // Only genuine input can initiate a completion check. Rendering, resets,
            // scripted events and selecting units never run the check.
            if (!event.isTrusted) return;
            if (JSON.stringify(next) === JSON.stringify(state)) { paint(); return; }
            state = next;
            paint();
            if (done) return;
            cancelTimer();
            showStatus();
            if (!definition.complete(state)) return;
            if (!definition.hold) { complete(); return; }
            showStatus(true);
            timer = setTimeout(() => {
                if (definition.complete(state)) complete();
            }, definition.hold);
        }

        function restart() {
            cancelTimer();
            state = structuredClone(definition.initial);
            done = false;
            showStatus();
            paint();
            onChange();
        }

        for (const control of definition.controls) {
            if (control.action) {
                const field = element('button', 'scratch-control-button', control.label);
                field.type = 'button';
                field.dataset.control = control.key;
                field.addEventListener('click', event => {
                    if (event.isTrusted) apply(event, control.action(state));
                });
                controls.append(field);
            } else {
                const label = element('label', 'scratch-control-range');
                const caption = element('span', 'scratch-control-caption', control.label);
                const value = element('strong', 'scratch-control-value');
                const field = element('input');
                field.type = 'range';
                field.min = control.min;
                field.max = control.max;
                field.step = control.step;
                field.dataset.control = control.key;
                field.setAttribute('aria-label', control.label);
                field.addEventListener('input', event => {
                    const number = field.valueAsNumber;
                    if (!event.isTrusted || number === state[control.key]) { paint(); return; }
                    apply(event, control.update ? control.update(state, number) : { ...state, [control.key]: number });
                });
                caption.append(value);
                label.append(caption, field);
                controls.append(label);
                inputs.set(control.key, { field, value });
            }
        }
        reset.addEventListener('click', event => { if (event.isTrusted) restart(); });
        card.append(header, element('p', 'scratch-task-instruction', definition.instruction), goal, stage, output, controls, reset);
        container.append(card);
        restart();
        return cancelTimer;
    }

    function mount(container, unitId) {
        const definitions = tasks[unitId];
        if (!container || !definitions) return () => {};
        const title = element('div', 'scratch-lab-title');
        const count = element('span', 'scratch-lab-count');
        title.append(element('h3', '', '動手操作'), count);
        const jumps = element('nav', 'scratch-task-jumps');
        jumps.setAttribute('aria-label', '選擇操作任務');
        const list = element('div', 'scratch-task-list');
        container.replaceChildren(title, element('p', 'scratch-lab-note', '自由選擇任務，親手調整元件，觀察舞台與數值；達標後即時打勾。'), jumps, list);
        const jumpButtons = definitions.map((definition, index) => {
            const choice = element('button', 'scratch-task-jump', `${index + 1}. ${definition.title}`);
            choice.type = 'button';
            choice.addEventListener('click', () => {
                const card = list.children[index];
                if (card) { card.focus({ preventScroll: true }); card.scrollIntoView({ block: 'start' }); }
            });
            jumps.append(choice);
            return choice;
        });
        const updateCount = () => {
            count.textContent = `${list.querySelectorAll('[data-state="done"]').length} / ${definitions.length} 完成`;
            jumpButtons.forEach((choice, index) => {
                const done = list.children[index]?.dataset.state === 'done';
                choice.dataset.done = String(done);
                choice.textContent = `${done ? '✓ ' : ''}${index + 1}. ${definitions[index].title}`;
            });
        };
        const cleanup = definitions.map((definition, index) => mountTask(list, definition, index, updateCount));
        updateCount();
        return () => {
            cleanup.forEach(stop => stop());
            container.replaceChildren();
        };
    }

    global.ScratchHandsOn = Object.freeze({ mount });
})(window);
