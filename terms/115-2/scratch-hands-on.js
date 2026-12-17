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
            if (!event.isTrusted || JSON.stringify(next) === JSON.stringify(state)) return;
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
        const list = element('div', 'scratch-task-list');
        container.replaceChildren(title, element('p', 'scratch-lab-note', '兩個任務都可以直接操作。調整元件，觀察舞台與數值；符合完成條件後會即時打勾。'), list);
        const updateCount = () => { count.textContent = `${list.querySelectorAll('[data-state="done"]').length} / ${definitions.length} 完成`; };
        const cleanup = definitions.map((definition, index) => mountTask(list, definition, index, updateCount));
        updateCount();
        return () => {
            cleanup.forEach(stop => stop());
            container.replaceChildren();
        };
    }

    global.ScratchHandsOn = Object.freeze({ mount });
})(window);
