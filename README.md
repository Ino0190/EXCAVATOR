# ショベルワークス

20トン級の油圧ショベルを操縦し、土をすくって運ぶ一人用の3Dブラウザゲームです。自動運転を選ぶと、運転手とバケットの動きを観戦できます。

![ショベルがダンプに土を積むゲーム画面](preview.jpg)

## 遊び方

フォルダごと展開して、WebGL対応ブラウザで `index.html` を開いてください。ビルドは不要です。GitHub Pagesに手動で公開する場合は、`index.html` と同じ階層にこのフォルダの中身を置きます。リポジトリ名を `Shovel-Works` にした場合の公開先は <https://ino0190.github.io/Shovel-Works/> です。

| 作業 | クリア条件 |
| --- | --- |
| ダンプ積み込み | 土を5.0 m³、荷台に運ぶ |
| 指定区画に盛土 | 白線の内側に1.8 m³を盛る |
| 基礎の穴掘り | 縦長の粘土の区画で3測点を45 cm以上掘り、残土を1.5 m³以上運ぶ |

穴掘りでは奥の測点から始め、爪を入れたらアームを引きながらバケットを巻きます。5本の爪の筋と切刃が削った跡を確認できます。[掘削動画（8秒）](clay-cut.mp4) · [掘り上がった溝](pit-view.jpg)

## 操作

| 操作 | キー |
| --- | --- |
| 前進・後退 ／ 履帯で左右に旋回 | W・S ／ A・D |
| 上部旋回 | Q・E |
| ブームを上げる・下げる | ↑・↓ |
| アームを引く・伸ばす | ←・→ |
| バケットを巻く・開く | Z・X |
| 外観・運転席・俯瞰・運転手を切り替える | C |
| 運転席の計器を拡大・縮小 | M |
| 一時停止・再開 | Esc |

タッチ画面では画面下のボタンを長押しします。運転席で画面をドラッグすると上下左右を見回せます。計器にエンジン回転数・積載率・爪先の高さを表示します。「運転手」視点では手とレバー、足とペダルの動きが見えます。[運転席の計器](cab-meter.jpg) · [運転手の操作画面](operator-view.jpg)

## 素材とクレジット

- 3D描画にThree.jsを使用しています。[MITライセンス](vendor/THREE-LICENSE)
- エンジン音にはT.Voekler作「A small orange excavator shoveling gravel」を使用しました。抜粋をモノラルに変換し、帯域・音量を調整してループをつないでいます。収録データと試聴音声のライセンスはCC BY-SA 3.0 Unportedです。[原録音](https://commons.wikimedia.org/wiki/File:A_small_orange_excavator_shoveling_gravel.ogg) · [ライセンス](https://creativecommons.org/licenses/by-sa/3.0/) · [ゲーム音の試聴](work-sounds.mp3)
- ショベルはコマツPC210系、ダンプは日野プロフィアの製品写真・寸法を造形の参考にしています。ゲームの作業条件と挙動は架空の設定です。[コマツの参考機](https://www.komatsu.eu/en/excavators/crawler-excavators/standard-crawler-excavators/pc210lcnlc-11) · [日野プロフィア](https://www.hino.co.jp/profia/lineup_list/index.html#dumpmixer)
