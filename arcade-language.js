(() => {
  const settings = {"storage": "inoarcade.excavator.language", "title": "Shovel Works | Excavator Simulator", "exclude": [], "originalCaptures": false};
  const pairs = [
    ["ショベルワークス | 油圧ショベル", "Shovel Works | Excavator Simulator"],
    ["ショベルワークス", "Shovel Works"],
    ["作業音", "Machine sound"],
    ["音 OFF", "Sound OFF"],
    ["視点切替（C）", "Change view (C)"],
    ["視点", "View"],
    ["外観", "Exterior"],
    ["一時停止（Esc）", "Pause (Esc)"],
    ["一時停止", "Pause"],
    ["油圧ショベル作業場。キーボードまたは画面のボタンで操作できます。", "Excavator worksite. Use the keyboard or on-screen controls."],
    ["← アーケードに戻る", "← Back to INO ARCADE"],
    ["20 t 級 クローラーショベル", "20-ton crawler excavator"],
    ["爪先を合わせて土をすくい、", "Line up the bucket teeth and scoop the soil."],
    ["旋回して狙った場所へ。", "Swing to the target and unload."],
    ["作業を選択", "Choose a job"],
    ["ダンプ積み込み", "Load the dump truck"],
    ["指定区画に盛土", "Fill the marked area"],
    ["穴掘り", "Dig a trench"],
    ["作業開始", "Start job"],
    ["▷ 自動運転を見る", "▷ Watch automatic operation"],
    ["作業状況", "Job status"],
    ["作業指示", "Work order"],
    ["計器を拡大（M）", "Enlarge instruments (M)"],
    ["計器", "Instruments"],
    ["搬入量", "Delivered"],
    ["バケット", "Bucket"],
    ["作業時間", "Time"],
    ["運転席の計器", "Cab instruments"],
    ["操作パネル", "Controls"],
    ["手動に切替", "Take over"],
    ["再開", "Resume"],
    ["やり直す", "Restart"],
    ["作業を選ぶ", "Choose a job"],
    ["走行", "Travel"],
    ["前進", "Forward"],
    ["後退", "Reverse"],
    ["履帯旋回", "Track steering"],
    ["左", "Left"],
    ["右", "Right"],
    ["上部旋回", "Swing"],
    ["ブーム", "Boom"],
    ["上げ", "Raise"],
    ["下げ", "Lower"],
    ["アーム", "Stick"],
    ["引く", "Retract"],
    ["伸ばす", "Extend"],
    ["巻く", "Curl"],
    ["開く", "Open"],
    ["計器を閉じる", "Close instruments"],
    ["音 ON", "Sound ON"],
    ["深さ45 cmに到達", "45 cm depth reached"],
    ["空のときは爪先、満載時は排土の目安を輪で示します。画面をドラッグすると見回せます。C で視点を切り替えます。「運転手」で両手と足元を見られます。", "The marker shows the bucket teeth when empty and the drop point when loaded. Drag to look around. Press C to change view. Operator view shows your hands and feet."],
    ["作業完了", "Job complete"],
    ["3測点が深さ45 cmに到達 ・ 残土搬出", "Three points reached 45 cm · Spoil removed"],
    ["m³ ・ 作業時間", "m³ · Time"],
    ["・ 区画外への排土", "· Spills outside the target"],
    ["次の作業を見る", "Watch the next job"],
    ["次の作業へ", "Next job"],
    ["自己ベスト", "Personal best"],
    ["運転席", "Cab"],
    ["俯瞰", "Overhead"],
    ["運転手", "Operator"],
    ["｜ 残土", "| Spoil"],
    ["自動運転", "Automatic operation"],
    ["↓ で荷台や土の近くへ下げると、土が散りにくい", "Press ↓ to lower the bucket near the bed or ground and avoid spills."],
    ["X で少しずつ開いて排土", "Press X to open the bucket gradually and unload."],
    ["↑ で持ち上げ、", "Press ↑ to lift, then swing"],
    ["E で右の荷台", "right toward the truck with E."],
    ["Q で左の", "left with Q to the"],
    ["へ旋回", "."],
    ["残土置場に必要量を運ぼう", "Move the required amount to the spoil area."],
    ["測点", "Point"],
    ["の奥で爪を下げ、← で引きながら Z で巻く", ": lower the teeth beyond the mark, then retract with ← and curl with Z."],
    ["X でバケットを開き、土山へ", "Open the bucket with X and return to the soil pile."],
    ["Z で巻く、または ← で引いてすくう", "Curl with Z or retract with ← to scoop."],
    ["↓ でブームを下げて爪先を土山へ", "Lower the boom with ↓ to bring the bucket teeth to the pile."],
    ["Q / E で「掘削」の土山に爪先を合わせる", "Use Q / E to line up the bucket with the excavation pile."],
    ["3D作業場を開けませんでした。WebGLを利用できるブラウザーで開いてください。", "The 3D worksite could not open. Use a browser with WebGL support."],
    ["ダンプ", "Dump truck"],
    ["荷台", "Truck bed"],
    ["5.0 m³（満載約8杯）を右のダンプへ。荷台の前後に分けて積みましょう。", "Load 5.0 m³ (about 8 full buckets) into the truck on the right. Spread the load across the front and back of the bed."],
    ["盛土", "Fill"],
    ["盛土区画", "Fill area"],
    ["左手の白線の内側に 1.8 m³ を盛ってください。", "Place 1.8 m³ of soil inside the white lines on the left."],
    ["基礎の穴掘り", "Foundation trench"],
    ["残土置場", "Spoil area"],
    ["正面に伸びる粘土質の溝を奥から手前へ。A・B・Cを45 cmまで掘り、左へ残土を1.5 m³以上運びましょう。", "Dig the clay trench from the far end toward you. Reach 45 cm at A, B and C, and move at least 1.5 m³ of spoil to the left."],
    ["に土が届きました", "received soil."],
    ["区画外に排土。土はすくい直せます", "Soil spilled outside the target. You can scoop it up again."],
    ["荷台の縁より高くブームを上げよう", "Raise the boom above the edge of the truck bed."],
    ["荷台に近すぎます。ブームを上げてから動かそう", "Too close to the truck bed. Raise the boom before moving."],
    ["粘土を切り取っています", "Cutting clay"],
    ["土をすくっています", "Scooping soil"],
    ["掘 削", "EXCAVATION"],
    ["土山に爪先を合わせる", "Line up the bucket teeth with the pile."],
    ["土に爪先を入れる", "Push the teeth into the soil."],
    ["バケットを巻いてすくう", "Curl the bucket and scoop."],
    ["土を持ち上げる", "Lift the soil."],
    ["搬入先へ旋回する", "Swing toward the target."],
    ["荷台・盛土の表面に近づける", "Lower the bucket toward the bed or fill."],
    ["低い位置で少しずつ排土する", "Unload gradually from a low position."],
    ["縁を越えて土山へ戻る", "Clear the edge and return to the pile."],
    ["溝の中心線に履帯と爪先を合わせる", "Align the tracks and the bucket teeth with the trench centerline."],
    ["アームを手前へ引き、粘土をすくう", "Retract the stick to scoop up the clay."],
    ["エンジン回転", "Engine RPM"],
    ["バケット積載", "Bucket load"],
    ["爪先の対地高", "Teeth above ground"],
    ["エンジン ◇ rpm、バケット ◇ %、爪先の対地高 ◇ m", "Engine {1} rpm, bucket {2}%, teeth {3} m above ground"],
    ["自動運転 ◇", "Automatic operation · {1}"],
    ["↑ で持ち上げ、E で右の荷台へ旋回", "Press ↑ to lift, then E to swing right to the truck bed."],
    ["↑ で持ち上げ、Q で左の◇へ旋回", "Press ↑ to lift, then Q to swing left to {1}."],
    ["測点 ◇ の奥で爪を下げ、← で引きながら Z で巻く", "Point {1}: lower the teeth beyond the mark, then retract with ← and curl with Z."],
    ["自己ベスト ◇", "Personal best: {1}"],
    ["搬入量 ◇ m³ ・ 作業時間 ◇ ・ 区画外への排土 ◇ m³", "Delivered {1} m³ · Time {2} · Spilled {3} m³"],
    ["3測点が深さ45 cmに到達 ・ 残土搬出 ◇ m³ ・ 作業時間 ◇ ・ 区画外への排土 ◇ m³", "Reached 45 cm at all three points · Removed {1} m³ · Time {2} · Spilled {3} m³"],
    ["◇ ｜ 残土 ◇", "{1} | Spoil {2}"],
    ["◇に土が届きました", "Soil delivered to {1}."],
    ["スピード", "Speed"],
    ["上部旋回（左）", "Swing left"],
    ["上部旋回（右）", "Swing right"]
  ];
(() => {
  'use strict';

  const url = new URL(location.href);
  const requested = url.searchParams.get('lang');
  let lang = requested === 'en' ? 'en' : 'ja';
  try {
    if (requested === 'ja' || requested === 'en') localStorage.setItem(settings.storage, requested);
    else if (localStorage.getItem(settings.storage) === 'en') lang = 'en';
  } catch {}
  const english = lang === 'en';
  document.documentElement.lang = lang;
  const japanese = /[ぁ-んァ-ヶ一-龠]/;
  const normalize = text => text.trim().replace(/\s+/gu, ' ');
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const dictionary = new Map(pairs.filter(([source]) => !source.includes('◇')));
  const templates = pairs.filter(([source]) => source.includes('◇'))
    .sort((a,b) => b[0].replaceAll('◇','').length - a[0].replaceAll('◇','').length)
    .map(([source,target]) => [new RegExp('^' + source.split('◇').map(escape).join('(.*?)') + '$','u'), target]);
  // Units and short labels that may carry a numeric value are matched in their own context.
  const units = [
    [/([0-9.]+)\s*ノット/gu,'$1 kn'],[/([0-9.]+)\s*秒/gu,'$1 s'],
    [/([0-9.]+)\s*分/gu,'$1 min'],[/([0-9.]+)\s*点/gu,'$1 pts'],
    [/([0-9.]+)\s*倍速?/gu,'$1×'],[/([0-9.]+)\s*隻/gu,'$1 ships'],
  ];

  const cached=new Map();
  function translate(source, depth = 0) {
    if (!english || typeof source !== 'string' || !japanese.test(source)) return source;
    if (depth || source.length>500) return render(source,depth);
    if (!cached.has(source)) {
      if(cached.size>=1600)cached.clear();
      cached.set(source,render(source,0));
    }
    return cached.get(source);
  }

  function render(source,depth) {
    if (!english || typeof source !== 'string' || !japanese.test(source)) return source;
    const value = normalize(source);
    if (dictionary.has(value)) return dictionary.get(value);
    if (depth < 2) for (const [pattern,target] of templates) {
      const match = value.match(pattern);
      if (match) return target.replace(/\{(\d+)\}/g, (_,i) => settings.originalCaptures ? (match[Number(i)] ?? '') : translate(match[Number(i)] ?? '', depth+1));
    }
    // Intermediate fragments in counters and HUDs are deliberately kept out of the sentence table.
    let updated=source;
    for (const [pattern,replacement] of units) updated=updated.replace(pattern,replacement);
    const parts = updated.split(/(\s+[｜／・·/]\s+|\n)/u);
    if (parts.length > 1 && depth<2) updated=parts.map((part,i) => {
      if(i%2)return part;
      const text=translate(part,depth+1);
      return text===part?part:part.match(/^\s*/u)[0]+text+part.match(/\s*$/u)[0];
    }).join('');
    return updated;
  }
  window.arcadeText = translate;

  function switchLanguage() {
    const next = english ? 'ja' : 'en';
    try { localStorage.setItem(settings.storage, next); } catch {}
    url.searchParams.set('lang', next);
    location.replace(url);
  }

  const excluded = ['script','style','code','kbd','[contenteditable]','[data-arcade-original]',...settings.exclude].join(',');
  const attributes = ['alt','aria-label','placeholder','title'];
  function textNode(node) {
    if (!node.parentElement || node.parentElement.closest('textarea,'+excluded)) return;
    const next = translate(node.data);
    if (node.data === next) return;
    const option = node.parentElement.closest('option');
    if (option && !option.hasAttribute('value')) option.setAttribute('value',option.value);
    const lead = node.data.match(/^\s*/u)[0], tail = node.data.match(/\s*$/u)[0];
    node.data = lead + next.trim() + tail;
  }
  function labelElement(el) {
    if (el.closest(excluded)) return;
    for (const name of attributes) {
      const before = el.getAttribute(name);
      if (before === null) continue;
      const after = translate(before);
      if (before !== after) el.setAttribute(name, after);
    }
  }
  function walk(parent) {
    if (parent.nodeType === Node.TEXT_NODE) { textNode(parent); return; }
    if (parent.nodeType !== Node.ELEMENT_NODE || parent.matches(excluded)) return;
    labelElement(parent);
    for (const child of Array.from(parent.childNodes)) walk(child);
  }
  function start() {
    for (const button of document.querySelectorAll('[data-arcade-language]')) {
      button.textContent = english ? '日本語' : 'English';
      button.lang = english ? 'ja' : 'en';
      button.addEventListener('click', switchLanguage);
    }
    if (!english) return;
    document.title = settings.title;
    walk(document.body);
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'characterData') textNode(record.target);
        else if (record.type === 'attributes') labelElement(record.target);
        else for (const child of record.addedNodes) walk(child);
      }
    }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
  }
  document.addEventListener('DOMContentLoaded',start,{once:true});
})();
})();
