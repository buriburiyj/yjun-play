/* Yjun Play i18n — single table, every entry has [ko, en, ja] so key counts always match. */
(function () {
  var RAW = {
    /* ---------- header / hero ---------- */
    hero_badge: ["🎮 무료 웹 미니게임 허브", "🎮 Free web mini-game hub", "🎮 無料ウェブミニゲームハブ"],
    hero_title: ["친구한테 링크 보내고, 바로 대결하자", "Send a link to a friend. Battle instantly.", "友達にリンクを送って、すぐ対決しよう"],
    hero_sub: [
      "설치 없이 3종 미니게임에서 점수를 뽑고, 도전장 링크로 친구 기록을 깨세요. 기록은 실시간 랭킹에 쌓입니다.",
      "Score in 3 instant mini-games, then share a challenge link to beat your friend's record. Scores pile up on the live leaderboard.",
      "3つのミニゲームでスコアを出して、挑戦リンクで友達の記録を破ろう。記録はリアルタイムランキングに残ります。"
    ],
    yt_cta: ["▶ Yjun Lab 쇼츠 보기", "▶ Watch Yjun Lab Shorts", "▶ Yjun Lab ショートを見る"],
    lang_label: ["언어 선택", "Choose language", "言語を選択"],

    /* ---------- games meta ---------- */
    g1_title: ["절대 못 누르는 버튼", "Don't Press the Button", "絶対に押せないボタン"],
    g1_desc: [
      "버튼이 도망치고, 쪼그라들고, 4개로 갈라진다. 가짜와 함정을 뚫고 10단계 트롤링에 도전!",
      "The button runs, shrinks and splits into four. Dodge fakes and traps through 10 trolling stages!",
      "ボタンが逃げて、縮んで、4つに分裂する。偽物と罠をかわして10ステージのいたずらに挑戦！"
    ],
    g2_title: ["반응속도 & 5.00초 멈추기", "Reaction & Stop at 5.00s", "反応速度 & 5.00秒ストップ"],
    g2_desc: [
      "초록색이 켜지면 3번 반응속도를 재고, 숨겨진 타이머를 감으로 정확히 5.00초에 멈춰라.",
      "Time your reaction 3 times when the screen turns green, then stop a hidden timer at exactly 5.00s.",
      "緑になったら反応速度を3回計測、そして隠れたタイマーを感覚でピッタリ5.00秒で止めろ。"
    ],
    g3_title: ["순간 기억 그리드", "Instant Memory Grid", "瞬間記憶グリッド"],
    g3_desc: [
      "잠깐 보였다가 사라지는 숫자 1→N을 30초 안에 순서대로 탭해라. 라운드마다 숫자가 하나씩 늘어난다.",
      "Numbers 1→N flash briefly then vanish. Tap them in order within 30 seconds. One more number each round.",
      "一瞬で消える数字1→Nを30秒以内に順番にタップ。ラウンドごとに数字が1つ増える。"
    ],
    pr_card_badge: ["NEW · 원버튼 타이밍 패링", "NEW · one-tap timing parry", "NEW · ワンタップ・タイミングパリィ"],
    pr_card_title: ["셔링크 패리", "Shrink Parry", "シュリンク・パリィ"],
    pr_card_desc: [
      "벽이 좁아지는 네온 사각형 — 공이 벽에 닿는 순간 탭! PERFECT는 벽을 밀어내고, 놓치면 0.25초 만에 즉시 재시작. 가입 없이 바로 플레이.",
      "A glowing ball, a shrinking neon square — tap the instant the closing ring hits! PERFECT pushes walls back, a miss retries in 0.25s. Play now, no sign-up.",
      "縮むネオン枠の中をボールが飛ぶ — 閉じるリングが重なる瞬間にタップ！PERFECTで壁が押し戻り、ミスは0.25秒で即リトライ。登録なしで今すぐプレイ。"
    ],
    pr_card_cta: ["바로 플레이 →", "Play now →", "今すぐプレイ →"],
    ring_card_badge: ["NEW · 원형 탄성 액션", "NEW · circular bounce arcade", "NEW · 円形バウンスアクション"],
    ring_card_title: ["링 탈출 5%", "Ring Escape 5%", "リング・エスケープ 5%"],
    ring_card_desc: [
      "튕길 때마다 5% 빨라지는 공! 링을 돌려 작은 틈으로 탈출시키거나, ×8.56에서 링을 부숴라. 가입 없이 바로 플레이.",
      "Every bounce makes the ball 5% faster! Twist the ring, line up the tiny gap and escape — or shatter it at ×8.56. Play instantly, no sign-up.",
      "弾くたびに5%速くなるボール！リングを回して小さな隙間から脱出―×8.56でリングを砕け。登録なしで今すぐプレイ。"
    ],
    ring_card_cta: ["바로 플레이 →", "Play now →", "今すぐプレイ →"],
    sp_card_badge: ["NEW · 캐주얼 물리 액션", "NEW · casual physics arcade", "NEW · カジュアル物理アクション"],
    sp_card_title: ["분열 공 브레이커", "Split Ball Breaker", "分裂ボールブレイカー"],
    sp_card_desc: [
      "벽에 부딪힐 때마다 공이 2배로! 1개가 2,048개가 되어 번호 블록과 코어를 부순다. 가입 없이 바로 플레이.",
      "Every wall hit doubles the ball! Grow 1 ball into 2,048 and smash the numbered bricks and core. Play instantly, no sign-up.",
      "壁に当たるたびにボールが2倍！1個が2,048個になって番号ブロックとコアを壊せ。登録なしで今すぐプレイ。"
    ],
    sp_card_cta: ["바로 플레이 →", "Play now →", "今すぐプレイ →"],
    sw_card_badge: ["NEW · 클래식 벽돌깨기", "NEW · classic brick breaker", "NEW · クラシック・ブロック崩し"],
    sw_card_title: ["스와이프 브릭 브레이커", "Swipe Brick Breaker", "スワイプ・ブリックブレイカー"],
    sw_card_desc: [
      "끌어서 조준, 놓아서 발사. 벽돌 숫자만큼 한 대씩 깎고, 초록 공을 맞히면 다음 턴 공이 +1. 매 턴 새 줄이 내려오는 정통 규칙 그대로. 가입 없이 바로 플레이.",
      "Drag to aim, release to fire. Chip down the brick numbers, hit the green ball for +1 ball next turn. The classic brick breaker — a new row drops every turn. Play instantly, no sign-up.",
      "引いて狙い、離して発射。ブロックの数字を削り、緑のボールに当てると次のターンのボールが+1。毎ターン新しい列が降りてくる定番ルールそのまま。登録なしで今すぐプレイ。"
    ],
    sw_card_cta: ["바로 플레이 →", "Play now →", "今すぐプレイ →"],
    play_btn: ["플레이", "Play", "プレイ"],
    best_value: ["최고 {score}점", "Best {score}", "自己ベスト {score}点"],
    best_none: ["아직 기록 없음", "No record yet", "記録なし"],
    game_meta_line: ["숏폼 미니게임", "Short-form mini-game", "ショート向けミニゲーム"],

    /* ---------- generic ---------- */
    back: ["← 허브로", "← Hub", "← ハブへ"],
    start: ["시작하기", "Start", "スタート"],
    retry: ["다시 하기", "Play again", "もう一度"],
    home: ["다른 게임 보기", "All games", "他のゲームへ"],
    score_unit: ["점", "pts", "点"],
    loading: ["불러오는 중...", "Loading...", "読み込み中..."],
    refresh: ["새로고침", "Refresh", "更新"],
    toast_copied: ["도전장 링크를 복사했어요! 친구에게 붙여넣어 보내세요.", "Challenge link copied! Paste it to a friend.", "挑戦リンクをコピーしました！友達に送ってね。"],
    toast_copy_fail: ["복사가 안 됐어요. 아래 링크를 길게 눌러 복사하세요.", "Copy failed. Long-press the link below to copy it.", "コピーできませんでした。下のリンクを長押ししてコピーしてください。"],

    /* ---------- game 1: don't press ---------- */
    dp_stage_label: ["단계 {n}/10", "Stage {n}/10", "ステージ {n}/10"],
    dp_time_label: ["남은 시간 {s}초", "{s}s left", "残り {s}秒"],
    dp_start_title: ["버튼을 누르면 시작!", "Press the button to start!", "ボタンを押してスタート！"],
    dp_start_sub: ["10단계 트롤링이 기다립니다. 각오하세요.", "10 trolling stages await. Brace yourself.", "10ステージのいたずらが待ってる。覚悟して。"],
    dp_tip_1: ["1단계: 화면 속 버튼을 탭하세요. 쉽죠?", "Stage 1: Tap the button on screen. Easy, right?", "ステージ1：画面のボタンをタップ。簡単でしょ？"],
    dp_tip_2: ["2단계: 버튼이 도망다녀요! 3번 도망가면 지쳐서 멈춥니다.", "Stage 2: It runs away! After 3 dodges it gets tired and stops.", "ステージ2：ボタンが逃げる！3回逃げたら疲れて止まる。"],
    dp_tip_3: ["3단계: 도망칠 때마다 쪼그라듭니다. 침착하게 잡으세요!", "Stage 3: It shrinks every time it dodges. Catch it calmly!", "ステージ3：逃げるたびに縮む。落ち着いて捕まえよう！"],
    dp_tip_4: ["4단계: 4개로 분열! 진짜는 하나뿐, 가짜를 누르면 시간이 깎입니다.", "Stage 4: Splits into 4! Only one is real. Tapping a fake costs you time.", "ステージ4：4つに分裂！本物は1つ、偽物を押すと時間が減る。"],
    dp_tip_5: ["5단계: '눌러도 0점' 버튼은 함정! 진짜 버튼은 아주 작게 숨어 있습니다.", "Stage 5: The '0 points' button is a trap! The real one hides, tiny.", "ステージ5：「押しても0点」ボタンは罠！本物はすごく小さく隠れてる。"],
    dp_tip_6: ["6단계: 타임어택 시작! 5초 안에 눌러야 합니다.", "Stage 6: Time attack starts! Press it within 5 seconds.", "ステージ6：タイムアタック開始！5秒以内に押せ。"],
    dp_tip_7: ["7단계: 4.5초 안에 작아지는 버튼을 잡아라!", "Stage 7: Catch the shrinking button within 4.5 seconds!", "ステージ7：4.5秒以内に縮むボタンを捕まえろ！"],
    dp_tip_8: ["8단계: 4초 안에 분열된 진짜 버튼을 찾아라!", "Stage 8: Find the real button among the split within 4 seconds!", "ステージ8：4秒以内に分裂した本物を見つけろ！"],
    dp_tip_9: ["9단계: 3.5초 안에 함정을 피해 진짜 버튼을 눌러라!", "Stage 9: Avoid the trap and hit the real button within 3.5 seconds!", "ステージ9：3.5秒以内に罠を避けて本物を押せ！"],
    dp_tip_10: ["최종 보스: 4초! 도망가고 작아지고 갈라진다. 전부 뚫어라!", "Final boss: 4 seconds! It runs, shrinks and splits. Break through!", "最終ボス：4秒！逃げて縮んで分裂する。全部突破しろ！"],
    dp_press: ["눌러!", "PUSH!", "押せ!"],
    dp_real: ["진짜", "REAL", "本物"],
    dp_trap: ["눌러도 0점", "0 points", "押しても0点"],
    dp_dodged: ["잡았다! 버튼이 도망갔습니다 (남은 도피 {n}회)", "Gotcha! It dodged (dodges left: {n})", "捕まえた！逃げられた（残り回避 {n}回）"],
    dp_tired: ["버튼이 지쳤어요! 지금 누르세요!", "The button is tired! Press it now!", "ボタンが疲れた！今押して！"],
    dp_fake: ["가짜 버튼! ❌", "Fake button! ❌", "偽物ボタン！❌"],
    dp_trap_hit: ["함정에 걸렸다! 😂", "You fell for the trap! 😂", "罠にかかった！😂"],
    dp_penalty: ["{s}초 페널티!", "{s}s penalty!", "{s}秒ペナルティ！"],
    dp_stage_clear: ["✅ {n}단계 통과!", "✅ Stage {n} clear!", "✅ ステージ{n}クリア！"],
    dp_timeout: ["⏰ 시간 초과!", "⏰ Time's up!", "⏰ 時間切れ！"],
    dp_cleared_all: ["10단계 완전 정복!", "All 10 stages conquered!", "10ステージ完全制覇！"],
    dp_failed_at: ["{n}단계에서 좌절 💀", "Down at stage {n} 💀", "ステージ{n}で挫折 💀"],
    dp_detail_cleared: ["통과한 단계: {n}/10", "Stages cleared: {n}/10", "クリアしたステージ：{n}/10"],
    dp_detail_time: ["기록 시간: {s}초", "Total time: {s}s", "記録タイム：{s}秒"],

    /* ---------- game 2: reflex ---------- */
    rf_idle_title: ["탭해서 시작", "Tap to start", "タップでスタート"],
    rf_idle_sub: ["① 반응속도 3회 평균 → ② 5.00초 감으로 멈추기", "① 3-round reaction average → ② Stop at 5.00s by feel", "① 反応速度3回平均 → ② 5.00秒を感覚でストップ"],
    rf_wait: ["초록색이 되면 바로 탭!", "Tap the moment it turns green!", "緑になったらすぐタップ！"],
    rf_wait_sub: ["아직 빨간불... 참으세요", "Still red... hold it", "まだ赤信号…我慢して"],
    rf_go: ["지금 탭!!", "TAP NOW!!", "今タップ!!"],
    rf_early: ["너무 빨라요! 함정이었습니다 😅", "Too early! That was a trap 😅", "早すぎ！罠でした😅"],
    rf_early_sub: ["탭해서 다시", "Tap to retry", "タップしてやり直し"],
    rf_round: ["{i}/3회 · {ms}ms", "Round {i}/3 · {ms}ms", "{i}/3回 · {ms}ms"],
    rf_round_sub: ["탭해서 다음으로", "Tap for next", "タップで次へ"],
    rf_partA_done: ["반응속도 3회 평균: {ms}ms", "3-round reaction average: {ms}ms", "反応速度3回平均：{ms}ms"],
    rf_partA_score: ["반응속도 점수: {score}점", "Reaction score: {score}", "反応速度スコア：{score}点"],
    rf_continue: ["② 5.00초 멈추기 도전 → 탭!", "② Stop at 5.00s → tap!", "② 5.00秒ストップ挑戦 → タップ！"],
    rf_continue_sub: ["타이머는 숨겨져 있습니다. 감으로 세세요", "The timer is hidden. Count by feel", "タイマーは隠れてる。感覚で数えて"],
    rf_stop_go: ["5.00초라고 생각하면 탭!", "Tap when you think it's 5.00s!", "5.00秒だと思ったらタップ！"],
    rf_stop_sub: ["타이머 숨김 · 감으로 정확히 5.00초", "Timer hidden · hit exactly 5.00s by feel", "タイマー非表示 · 感覚でピッタリ5.00秒"],
    rf_stop_result: ["{s}초에 멈춤 · 오차 {err}ms", "Stopped at {s}s · error {err}ms", "{s}秒でストップ · 誤差 {err}ms"],
    rf_detail_avg: ["반응속도 평균: {ms}ms ({score}점)", "Reaction average: {ms}ms ({score} pts)", "反応速度平均：{ms}ms（{score}点）"],
    rf_detail_stop: ["5.00초 멈추기: {s}초 · 오차 {err}ms ({score}점)", "5.00s stop: {s}s · error {err}ms ({score} pts)", "5.00秒ストップ：{s}秒 · 誤差 {err}ms（{score}点）"],
    rf_title_done: ["반응속도 & 타이머 테스트 완료", "Reaction & timer test complete", "反応速度＆タイマーテスト完了"],

    /* ---------- game 3: memory ---------- */
    mg_start_title: ["탭해서 시작", "Tap to start", "タップでスタート"],
    mg_start_sub: ["30초 안에 최대한 많은 라운드를 클리어!", "Clear as many rounds as you can in 30 seconds!", "30秒以内にできるだけ多くのラウンドをクリア！"],
    mg_peek_hint: ["숫자를 외우세요! {ms}초 뒤 사라집니다", "Memorize the numbers! They vanish in {ms}s", "数字を覚えて！{ms}秒後に消える"],
    mg_tap_hint: ["1부터 차례대로 탭! (남은 시간 {s}초)", "Tap from 1 in order! ({s}s left)", "1から順番にタップ！（残り {s}秒）"],
    mg_round: ["라운드 {r} · 숫자 {n}개", "Round {r} · {n} numbers", "ラウンド{r} · 数字{n}個"],
    mg_round_clear: ["라운드 {r} 클리어!", "Round {r} clear!", "ラウンド{r}クリア！"],
    mg_wrong: ["틀린 숫자! 💥", "Wrong number! 💥", "違う数字！💥"],
    mg_timeout: ["⏰ 30초 종료!", "⏰ 30 seconds over!", "⏰ 30秒終了！"],
    mg_detail_rounds: ["클리어한 라운드: {r}", "Rounds cleared: {r}", "クリアしたラウンド：{r}"],
    mg_detail_max: ["외운 최대 숫자: {n}개", "Max numbers memorized: {n}", "覚えた最大の数字：{n}個"],
    mg_detail_time: ["남은 시간: {s}초", "Time left: {s}s", "残り時間：{s}秒"],

    /* ---------- challenge banner ---------- */
    challenge_banner: ["🔥 {name}님의 기록({score}점) 깨기 도전!", "🔥 Beat {name}'s record ({score})!", "🔥 {name}さんの記録（{score}点）を破る挑戦！"],
    challenge_sub: ["같은 게임에서 {score}점을 넘으면 승리!", "Score more than {score} in the same game to win!", "同じゲームで{score}点を超えたら勝利！"],
    challenge_start: ["도전 시작", "Start challenge", "挑戦スタート"],
    challenge_inline: ["🔥 {name}님의 {score}점 깨기 도전 중", "🔥 Challenging {name}'s {score}", "🔥 {name}さんの{score}点に挑戦中"],
    challenge_target: ["도전 상대: {name} · {score}점", "Rival: {name} · {score}", "挑戦相手：{name} · {score}点"],

    /* ---------- result overlay ---------- */
    res_win: ["🎉 승리! {name}님의 기록을 깼어요!", "🎉 Win! You beat {name}'s record!", "🎉 勝利！{name}さんの記録を破った！"],
    res_lose: ["😭 패배... {diff}점 부족해요", "😭 Defeat... {diff} short", "😭 敗北…あと{diff}点足りない"],
    res_tie: ["🤝 동점! 나란히 승부", "🤝 Tie! Dead even", "🤝 同点！引き分け"],
    res_nick_label: ["닉네임 (랭킹 등록용)", "Nickname (for the leaderboard)", "ニックネーム（ランキング登録用）"],
    res_nick_ph: ["예: 번개손", "e.g. QuickTap", "例：神指"],
    res_submit: ["랭킹 등록", "Submit to ranking", "ランキング登録"],
    res_submitting: ["등록 중...", "Submitting...", "登録中..."],
    res_rank_ok: ["🏆 랭킹 {rank}위 등록 완료!", "🏆 Ranked #{rank}!", "🏆 ランキング{rank}位で登録完了！"],
    res_rank_out: ["등록 완료! 아쉽게 TOP 10 밖이에요.", "Submitted! Just outside the top 10.", "登録完了！惜しくもTOP10圏外。"],
    res_rank_err: ["등록 실패 — 잠시 후 다시 시도해 주세요.", "Submit failed — please try again shortly.", "登録失敗 — 少し後でもう一度お試しください。"],
    res_nick_needed: ["닉네임을 1~12자로 입력해 주세요. (욕설·링크 불가)", "Enter a nickname of 1–12 characters (no profanity or links).", "ニックネームを1〜12文字で入力してください（暴言・リンク不可）。"],
    res_nick_bad: ["사용할 수 없는 닉네임이에요. 다른 이름으로 해주세요.", "That nickname isn't allowed. Try another.", "そのニックネームは使えません。別の名前にしてください。"],
    res_copy: ["🔗 도전장 링크 복사", "🔗 Copy challenge link", "🔗 挑戦リンクをコピー"],
    res_copy_before: ["닉네임을 정하고 링크를 복사하면 친구가 바로 도전할 수 있어요.", "Pick a nickname and copy the link — your friend can jump right in.", "ニックネームを決めてリンクをコピーすれば、友達がすぐ挑戦できるよ。"],
    res_registered: ["등록됨 ✓", "Submitted ✓", "登録済み ✓"],
    res_wait_nick: ["닉네임을 먼저 입력해 주세요.", "Enter a nickname first.", "先にニックネームを入力してください。"],
    res_copied_link: ["복사된 링크", "Copied link", "コピーしたリンク"],
    res_share_title: ["⚔️ 친구에게 도전장 보내기", "⚔️ Challenge a friend", "⚔️ 友達に挑戦状を送る"],
    res_share_summary: [
      "내 기록 {score}점 — 링크를 받은 친구가 바로 도전해요!",
      "My score: {score} — anyone with this link can jump straight in!",
      "自分の記録 {score}点 — リンクを受け取った友達がすぐ挑戦できる！"
    ],
    res_share_btn: ["📤 카톡·SNS로 보내기", "📤 Share via Kakao/SNS", "📤 Kakao・SNSで送る"],
    res_share_text: [
      "⚡ {game}에서 {score}점! 내 기록 깰 수 있어? 바로 도전 👉",
      "⚡ I scored {score} in {game}! Can you beat my record? 👉",
      "⚡ {game}で{score}点！記録を抜ける？今すぐ挑戦 👉"
    ],
    res_share_done: ["공유 창을 열었어요!", "Share sheet opened!", "共有シートを開きました！"],

    /* ---------- leaderboard ---------- */
    lb_title: ["실시간 랭킹 TOP 10", "Live leaderboard TOP 10", "リアルタイムランキング TOP 10"],
    lb_empty: ["아직 기록이 없어요. 첫 1등을 차지해 보세요!", "No records yet. Be the first #1!", "まだ記録がありません。最初の1位を取ろう！"],
    lb_error: ["랭킹을 불러오지 못했어요. 잠시 후 다시 확인해 주세요.", "Couldn't load the leaderboard. Try again shortly.", "ランキングを読み込めませんでした。後でもう一度確認してください。"],

    /* ---------- subscribe ---------- */
    sub_title: ["주간 새 미니게임 & 랭킹 초기화 알림", "Weekly new mini-games & ranking reset alerts", "毎週の新作ミニゲーム＆ランキングリセット通知"],
    sub_desc: ["새 미니게임이 나오거나 랭킹이 초기화될 때 이메일 1줄로만 알려드려요.", "One-line email only when a new game drops or the ranking resets.", "新作が出たときやランキングリセット時に1行メールでお知らせ。"],
    sub_ph: ["이메일 주소", "Email address", "メールアドレス"],
    sub_btn: ["구독", "Subscribe", "購読"],
    sub_ok: ["구독 완료! 새 소식만 1줄로 보내드릴게요.", "Subscribed! Only one-line updates from now on.", "購読完了！新着情報だけ1行で送ります。"],
    sub_dup: ["이미 구독 중이에요. 고마워요!", "You're already subscribed. Thanks!", "すでに購読中です。ありがとう！"],
    sub_invalid: ["이메일 주소를 확인해 주세요.", "Please check your email address.", "メールアドレスを確認してください。"],
    sub_err: ["구독에 실패했어요. 잠시 후 다시 시도해 주세요.", "Subscribe failed. Please try again shortly.", "購読に失敗しました。少し後でもう一度お試しください。"],
    sub_sending: ["구독 중...", "Subscribing...", "購読中..."],

    /* ---------- sponsor ---------- */
    sp_open: ["스폰서·광고 문의", "Sponsor / Ad inquiry", "スポンサー・広告のお問い合わせ"],
    sp_title: ["스폰서·광고 문의", "Sponsor / Ad inquiry", "スポンサー・広告のお問い合わせ"],
    sp_desc: ["Yjun Play에 브랜드·게임 노출을 제안하고 싶다면 아래 양식을 보내 주세요. 같은 내용이 yjunclaude@gmail.com으로도 전달됩니다.", "Want to feature your brand or game on Yjun Play? Send the form below. The same message also goes to yjunclaude@gmail.com.", "Yjun Playへのブランド・ゲーム露出のご提案は下のフォームから。同じ内容がyjunclaude@gmail.comにも届きます。"],
    sp_company: ["회사·브랜드명", "Company / brand", "会社・ブランド名"],
    sp_email: ["회신 이메일", "Reply email", "返信メール"],
    sp_area: ["희망 영역", "Placement", "希望枠"],
    sp_area_slot: ["게임 카드 스폰서", "Game card sponsor", "ゲームカードスポンサー"],
    sp_area_plan: ["시즌 랭킹 스폰서", "Season ranking sponsor", "シーズンランキングスポンサー"],
    sp_area_other: ["기타 제안", "Other proposal", "その他の提案"],
    sp_message: ["문의 내용", "Message", "お問い合わせ内容"],
    sp_submit: ["문의 보내기", "Send inquiry", "送信する"],
    sp_sending: ["보내는 중...", "Sending...", "送信中..."],
    sp_ok: ["문의가 접수됐어요! 빠른 시일 내에 회신드릴게요.", "Inquiry received! We'll reply soon.", "お問い合わせを受け付けました！早めに返信します。"],
    sp_err: ["접수에 실패했어요. 아래 이메일로 직접 보내 주세요.", "Couldn't submit. Please email us directly below.", "受付に失敗しました。下のメールへ直接送ってください。"],
    sp_mailto: ["또는 yjunclaude@gmail.com으로 메일 보내기", "Or email yjunclaude@gmail.com directly", "またはyjunclaude@gmail.comへ直接メール"],
    sp_required: ["필수 항목을 모두 입력해 주세요.", "Please fill in all required fields.", "必須項目をすべて入力してください。"],
    sp_email_invalid: ["이메일 주소를 확인해 주세요.", "Please check the email address.", "メールアドレスを確認してください。"],

    /* ---------- PWA / footer ---------- */
    pwa_install: ["📲 앱으로 설치", "📲 Install app", "📲 アプリとしてインストール"],
    pwa_ios: ["📲 iPhone: 공유(↑) → 홈 화면에 추가", "📲 iPhone: Share (↑) → Add to Home Screen", "📲 iPhone：共有(↑)→ホーム画面に追加"],
    pwa_close: ["닫기", "Close", "閉じる"],
    foot_note: ["Yjun Play · Yjun Lab 쇼츠 속 미니게임 허브", "Yjun Play · Mini-game hub of Yjun Lab Shorts", "Yjun Play · Yjun Lab ショートのミニゲームハブ"],
    foot_made: ["만든 사람: 최예준 · 문의 yjunclaude@gmail.com", "Made by Yejun Choi · contact yjunclaude@gmail.com", "制作：チェ・イェジュン · お問い合わせ yjunclaude@gmail.com"],
    cross_more: ["Yjun Lab의 다른 서비스", "More from Yjun Lab", "Yjun Lab の他のサービス"],

    /* ---------- auth / account ---------- */
    auth_login: ["로그인", "Sign in", "ログイン"],
    gate_left: ["🎁 무료 체험 1판 남음", "🎁 Free trial: 1 play left", "🎁 無料体験 残り1プレイ"],
    gate_done: ["체험 1판 완료 · 로그인하고 계속하기 →", "1 free play used · Log in to continue →", "体験1プレイ完了 · ログインして続ける →"],
    gate_login_msg: ["1초 무료 가입으로 무제한 이용 & 내 기록 저장", "Free sign-up in 1 second — unlimited plays & saved records", "1秒で無料登録 — 無制限プレイ＆記録保存"],
    guest_result_note: ["로그인하면 최고 기록 저장 · 랭킹 등록 · 친구 도전장 공유가 열려요.", "Log in to save your best score, join the ranking and share a challenge link.", "ログインすると自己ベスト保存・ランキング登録・挑戦リンク共有が使えます。"],
    auth_title: ["Yjun Play 로그인", "Sign in to Yjun Play", "Yjun Play ログイン"],
    auth_sub: ["닉네임·최고 기록·도전 전적을 기기 간에 동기화해요.", "Sync your nickname, best scores and challenge record across devices.", "ニックネーム・自己ベスト・挑戦戦績を端末間で同期します。"],
    auth_tab_login: ["로그인", "Log in", "ログイン"],
    auth_tab_signup: ["회원가입", "Sign up", "新規登録"],
    auth_email: ["이메일", "Email", "メール"],
    auth_email_ph: ["you@example.com", "you@example.com", "you@example.com"],
    auth_password: ["비밀번호", "Password", "パスワード"],
    auth_password_ph: ["6자 이상", "6+ characters", "6文字以上"],
    auth_password2: ["비밀번호 확인", "Confirm password", "パスワード確認"],
    auth_password2_ph: ["한 번 더 입력", "Enter again", "もう一度入力"],
    auth_working: ["처리 중...", "Working...", "処理中..."],
    auth_or: ["또는", "or", "または"],
    auth_google: ["Google로 계속하기", "Continue with Google", "Google で続ける"],
    auth_note: ["비밀번호는 PBKDF2-SHA256 해시로만 저장돼요. 로그아웃해도 이 기기의 닉네임·기록은 남아요.", "Passwords are stored only as PBKDF2-SHA256 hashes. Your local nickname and records stay on this device after logout.", "パスワードはPBKDF2-SHA256ハッシュのみ保存。ログアウト後もこの端末の記録は残ります。"],
    auth_account_title: ["내 계정", "My account", "マイアカウント"],
    auth_account_aria: ["계정 열기", "Open account", "アカウントを開く"],
    auth_logout: ["로그아웃", "Log out", "ログアウト"],
    auth_provider_google: ["Google 계정", "Google account", "Google アカウント"],
    auth_provider_password: ["이메일 계정", "Email account", "メールアカウント"],
    auth_sync_ok: ["☁️ 클라우드 동기화됨", "☁️ Synced to cloud", "☁️ クラウド同期済み"],
    auth_sync_saving: ["☁️ 동기화 중...", "☁️ Syncing...", "☁️ 同期中..."],
    auth_sync_off: ["⚠️ 동기화 실패 — 잠시 후 다시 시도돼요", "⚠️ Sync failed — will retry shortly", "⚠️ 同期失敗 — 後でもう一度"],
    auth_best_title: ["내 최고 기록", "My best scores", "自己ベスト"],
    auth_record_title: ["친구 도전 전적", "Challenge record", "挑戦戦績"],
    auth_record_line: ["승 {w} · 무 {t} · 패 {l}", "{w}W · {t}T · {l}L", "{w}勝 · {t}分 · {l}敗"],
    auth_nick_label: ["닉네임 (랭킹·도전장에 자동 사용)", "Nickname (auto-used in ranking & challenges)", "ニックネーム（ランキング・挑戦リンクに自動使用）"],
    auth_nick_save: ["닉네임 저장", "Save nickname", "ニックネーム保存"],
    auth_nick_saved: ["닉네임을 저장했어요.", "Nickname saved.", "ニックネームを保存しました。"],
    auth_err_invalid_email: ["이메일 주소를 확인해 주세요.", "Please check your email address.", "メールアドレスを確認してください。"],
    auth_err_password_too_short: ["비밀번호는 6자 이상이어야 해요.", "Password must be at least 6 characters.", "パスワードは6文字以上にしてください。"],
    auth_err_password_mismatch: ["비밀번호가 서로 달라요.", "Passwords don't match.", "パスワードが一致しません。"],
    auth_err_email_taken: ["이미 가입된 이메일이에요. 로그인해 주세요.", "This email is already registered. Please log in.", "すでに登録済みのメールです。ログインしてください。"],
    auth_err_use_google: ["이 이메일은 Google로 가입돼 있어요. Google로 계속하기를 눌러 주세요.", "This email uses Google sign-in. Tap Continue with Google.", "このメールはGoogle登録です。Googleで続けるを押してください。"],
    auth_err_invalid_credentials: ["이메일 또는 비밀번호가 올바르지 않아요.", "Wrong email or password.", "メールまたはパスワードが正しくありません。"],
    auth_err_rate_limited: ["잠시 요청이 많아요. 1분 뒤 다시 시도해 주세요.", "Too many attempts. Try again in a minute.", "試行が多すぎます。1分後にもう一度お試しください。"],
    auth_err_not_configured: ["로그인 서버가 아직 설정되지 않았어요.", "Login is not configured yet.", "ログインがまだ設定されていません。"],
    auth_err_generic: ["문제가 생겼어요. 잠시 후 다시 시도해 주세요.", "Something went wrong. Try again shortly.", "問題が発生しました。後でもう一度お試しください。"],
    auth_err_google: ["Google 로그인에 실패했어요. 다시 시도해 주세요.", "Google sign-in failed. Please try again.", "Googleログインに失敗しました。もう一度お試しください。"],
    auth_welcome: ["가입 완료! 기록이 이제 클라우드에 동기화돼요.", "Welcome! Your records now sync to the cloud.", "登録完了！記録がクラウドに同期されます。"],
    auth_welcome_back: ["다시 오신 걸 환영해요!", "Welcome back!", "おかえりなさい！"],
    auth_logged_out: ["로그아웃했어요. 기기에 있던 기록은 그대로예요.", "Logged out. Your local records are kept.", "ログアウトしました。端末の記録はそのままです。"],
    auth_cloud_restored: ["☁️ 클라우드 기록을 불러왔어요.", "☁️ Cloud records loaded.", "☁️ クラウド記録を読み込みました。"],

    /* ---------- VIP pass (no-login invite link · ad-free) ---------- */
    vip_chip_title: ["VIP 모드 · 광고·홍보 숨김 ({label})", "VIP mode · ads & promos hidden ({label})", "VIPモード · 広告・宣伝非表示 ({label})"],
    vip_notice_invalid: ["VIP 링크를 찾을 수 없어요. 일반 모드로 계속 이용할 수 있어요.", "We couldn't find that VIP link. You can keep using the site in normal mode.", "VIPリンクが見つかりません。通常モードでそのまま利用できます。"],
    vip_notice_used: ["이 VIP 링크는 이미 다른 기기에서 사용됐어요. 일반 모드로 계속 이용할 수 있어요.", "This VIP link was already claimed on another device. You can keep using the site in normal mode.", "このVIPリンクはすでに別の端末で使われています。通常モードでそのまま利用できます。"],
    vip_notice_expired: ["VIP 링크가 만료됐어요. 일반 모드로 계속 이용할 수 있어요.", "This VIP link has expired. You can keep using the site in normal mode.", "VIPリンクの期限が切れています。通常モードでそのまま利用できます。"],
    vip_notice_revoked: ["이 VIP 링크는 회수됐어요. 일반 모드로 계속 이용할 수 있어요.", "This VIP link was revoked. You can keep using the site in normal mode.", "このVIPリンクは取り消されました。通常モードでそのまま利用できます。"]
  };

  window.I18N = { ko: {}, en: {}, ja: {} };
  var langs = ["ko", "en", "ja"];
  Object.keys(RAW).forEach(function (k) {
    for (var i = 0; i < 3; i++) window.I18N[langs[i]][k] = RAW[k][i];
  });
  window.I18N_KEYS = Object.keys(RAW);
})();
