/**
 * Kịch bản phỏng vấn Oracle ERP (từ Book1.xlsx) — trang /phongvan/erp.
 * Giữ nguyên văn từng ô trong file. Chuỗi viết bằng dấu nháy kép để
 * scripts/generate_n1_furigana.py sinh furigana (src/data/jlpt-n1/furigana.json).
 */

/** Từ khó ghi chú cạnh đoạn văn (cột B / bảng từ trong file) */
export interface MsNote {
  ja: string;
  kana: string;
  vi?: string;
}

export interface MsPara {
  /** Nhãn đầu đoạn (何か / なぜ / どう作ったか) */
  lead?: readonly [ja: string, vi: string];
  ja: string;
  vi?: string;
  notes?: MsNote[];
  /** Danh sách gạch đầu dòng ngay sau đoạn */
  list?: string[];
}

export interface MsBlock {
  id: string;
  /** Nhãn nhỏ phía trên (No.1～No.3, MAKE UT…) */
  tag?: string;
  title?: string;
  /** Câu hỏi (ghi chú tiếng Việt trong file) */
  ask?: string;
  paras: MsPara[];
}

export interface MsTab {
  id: string;
  ja: string;
  vi: string;
  blocks: MsBlock[];
  /** Bảng từ chuyên môn (sheet Make BIP , UT) */
  glossary?: MsNote[];
}

const SELF: MsTab = {
  id: "jiko",
  ja: "自己紹介",
  vi: "Tự giới thiệu",
  blocks: [
    {
      id: "jiko-1",
      paras: [
        { ja: "本日はお忙しい中、お時間をいただき、ありがとうございます。ハ・スアン・タンと申します。IT業界で約8年の経験があり、そのうち約6年は日本での実務経験になります。" },
        { ja: "資格につきましては、日本語能力試験N2、TOEIC720点、日商簿記3級を取得しております。また、スキルシートにはまだ記載しておりませんが、生成AIのクロードを提供しているアンソロピック社の認定資格も3つ取得しております。アソシエイト、デベロッパー、アーキテクト・プロの3つです。" },
        { ja: "これまでのキャリアの前半では、主にWebサイトやアプリケーションの開発に携わってきました。フロントエンド、バックエンドからクラウド環境の構築まで幅広く対応し、要件定義、基本設計、詳細設計、UI/UXデザイン、プロトタイプの作成から、実装、テスト、リリース、運用・保守まで、一連の開発工程を経験しております。また、BrSEとして、お客様との仕様調整やオフショアチームのタスク・進捗・品質管理なども担当してきました。" },
        { ja: "直近の1年余りは、金融機関向けのオラクル・フュージョンERPの導入プロジェクトに、開発チームの一員として参画しております。主にGL、総勘定元帳モジュールを担当し、BIPを用いた帳票やインターフェース関連のレポート開発を中心に取り組んでおります。" },
        { ja: "また、これまでの開発経験と、先ほど申し上げた生成AI関連の資格取得を通じて得た知識を活かし、個人でもいくつかのアプリケーションを開発しております。その中には、現在のERP案件で学んだ会計業務の知識を取り入れたものもあります。" },
        { ja: "今後は、これまで培ってきたシステム開発の経験を活かしながら、オラクルERPや会計業務に関する専門性をさらに高め、御社のプロジェクトに貢献していきたいと考えております。" },
        { ja: "それでは、スキルシートに沿って、これまでの職務経歴について、直近の案件から順にご説明いたします。" },
      ],
    },
  ],
};

const CAREER: MsTab = {
  id: "keireki",
  ja: "職務経歴",
  vi: "Kinh nghiệm dự án",
  blocks: [
    {
      id: "keireki-0",
      paras: [{ ja: "それでは、スキルシートに沿って、これまで参画してきた案件についてご説明いたします。" }],
    },
    {
      id: "no1-3",
      tag: "No.1～No.3",
      paras: [
        { ja: "まず、1番から3番までの案件については、簡単にご説明いたします。この期間は、主にECサイトをはじめとしたWebサイトや業務アプリケーションの設計・開発、環境構築、運用・保守などを担当しておりました。" },
      ],
    },
    {
      id: "no4-5",
      tag: "No.4・No.5",
      paras: [
        {
          ja: "続いて、4番と5番では、建設業界向けの見積管理SaaS（サース）の開発に携わりました。建設工事の見積作成や予算・実績管理などをクラウド上で一元管理するサービスで、立ち上げ段階から設計・開発、機能拡張、運用・保守まで担当しました。",
          notes: [
            { ja: "一元管理", kana: "いちげんかんり" },
            { ja: "機能拡張", kana: "きのうかくちょう" },
          ],
        },
      ],
    },
    {
      id: "no6",
      tag: "No.6",
      paras: [
        {
          ja: "6番では、国内大手通信会社向けの2つの案件に、BrSEとして参画しました。1つは既存の固定電話サービスから新サービスへの顧客・契約データの移行、もう1つは複数のシステムに分散している顧客・請求・契約情報の統合案件です。開発業務に加え、お客様との仕様調整やオフショアチームの管理も担当しました。",
          notes: [{ ja: "分散", kana: "ぶんさん" }],
        },
      ],
    },
    {
      id: "no7",
      tag: "No.7",
      paras: [
        { ja: "続いて、7番と8番は、開発を中心に担当した案件です。7番では、建設業界向けの図面や物件情報を管理するアプリケーションの開発に携わりました。開発初期から参画し、ディレクトリ構成、ルーティング、API連携、共通機能など、プロジェクト全体の開発基盤をゼロから構築しました。" },
      ],
    },
    {
      id: "no8",
      tag: "No.8",
      paras: [
        { ja: "8番は、受注・出荷・在庫・売上などを管理する販売管理システムのマイグレーション案件です。限られた開発期間の中で、1人当たり1日500行から1,000行程度を目標に、既存のソースコードをVBAからVB.NETへ移行し、移行後の動作確認や各種テストまで担当しました。" },
      ],
    },
    {
      id: "no9",
      tag: "No.9",
      paras: [
        {
          ja: "9番は、官公庁向けの求人情報Webシステムの運用・保守案件です。BrSE兼SEとして参画し、既存機能の調査・確認、不具合修正、機能追加、データ更新から本番環境へのリリースまで担当しました。また、お客様との仕様調整やオフショアチームの管理も行いました。",
          notes: [
            { ja: "官公庁", kana: "かんこうちょう", vi: "Cơ quan hành chính nhà nước." },
            { ja: "求人情報", kana: "きゅうじんじょうほう", vi: "Thông tin tuyển dụng." },
          ],
        },
      ],
    },
    {
      id: "no10",
      tag: "No.10",
      paras: [
        { ja: "最後に、10番ですが、こちらは現在参画している金融機関向けのオラクル・フュージョンERPの導入案件です。開発チームの一員として、約1年2か月にわたり、主にGL、総勘定元帳モジュールを担当しております。" },
        { ja: "主な業務は、BIPを用いた帳票やインターフェース関連の開発です。SQLによるデータモデルの作成や、RTF、Excel、eTextなどのテンプレート開発に加え、OTBIを用いた分析レポートの作成も行っております。" },
        { ja: "その他、要件や標準機能の調査、リーダーとの対応方針の検討、詳細設計書の修正・追加、セットアップ支援なども担当しております。また、単体テストのケース作成・実施、FBDIによるデータ取込検証、業務フローやデータの整合性確認にも携わっております。" },
        {
          ja: "これまで様々なBIPの開発を担当してきましたが、代表的なものをいくつか挙げますと、",
          list: [
            "総勘定元帳（平残表・通貨別・月報）",
            "外貨損益計算書（PL）の円転処理（本部向け・仕訳生成BIP）",
            "移行振替前後仕訳サマリ突合",
            "仕訳明細一覧",
            "仕訳詳細レポート",
            "ERPダミー勘定の貸借一致確認（日次・月次）",
          ],
        },
        { ja: "などがございます。" },
      ],
    },
  ],
};

const WHAT = ["何か", "Là gì"] as const;
const WHY = ["なぜ", "Vì sao"] as const;
const HOW = ["どう作ったか", "Làm thế nào"] as const;

const BIP: MsTab = {
  id: "bip",
  ja: "BIP帳票",
  vi: "Các BIP đã làm",
  blocks: [
    {
      id: "bip-1",
      tag: "1",
      title: "ERPダミー勘定の貸借一致確認（日次・月次）",
      paras: [
        { lead: WHAT, ja: "ダミー勘定（配賦用中間勘定・片伝見合勘定など）に残高が残っている店番・通貨・科目を出すチェック帳票です。", vi: "Báo cáo kiểm tra, liệt kê những chi nhánh, tiền tệ, TK dummy (TK trung gian phân bổ, TK đối ứng bút toán một vế…) còn số dư." },
        { lead: WHY, ja: "ダミー勘定は一時的な受け皿で、正常なら残高は0になります。残っていれば配賦漏れや片側だけの仕訳なので、決算前に見つけるためです。", vi: "TK dummy chỉ là nơi trung chuyển tạm, bình thường số dư phải về 0. Nếu còn số dư thì có thể do phân bổ sót hoặc bút toán chỉ ghi một vế, nên cần phát hiện trước khi quyết toán." },
        { lead: HOW, ja: "期初残高はGL月次残高（GL_BALANCES）、月初〜当日の発生額は仕訳明細（GL_JE_LINES）から取りました。残高（借方−貸方）が0でない行だけを出しています。対象科目はDFF（ATTRIBUTE13）で管理しています。", vi: "Số dư đầu kỳ lấy từ GL月次残高（GL_BALANCES）, phát sinh từ đầu tháng đến ngày đó lấy từ 仕訳明細（GL_JE_LINES）. Chỉ xuất các dòng có số dư (Nợ − Có) khác 0. TK đối tượng được quản lý bằng DFF (ATTRIBUTE13)." },
      ],
    },
    {
      id: "bip-2",
      tag: "2",
      title: "総勘定元帳（平残表・通貨別・月報）",
      paras: [
        { lead: WHAT, ja: "国内店の勘定科目ごとの当月・当期・当年の平均残高を、通貨別に資産・負債の形で出す月次帳票です。", vi: "Báo cáo tháng xuất số dư bình quân tháng, quý, năm của từng TK, theo từng tiền tệ, cho các chi nhánh trong nước, chia bên tài sản và bên nợ." },
        { lead: WHY, ja: "銀行では月末残高だけでなく平均残高が、資金量の把握や利鞘分析、経営報告の基礎になるためです。", vi: "Ở ngân hàng, ngoài số dư cuối tháng thì số dư bình quân là cơ sở để nắm quy mô vốn, phân tích chênh lệch lãi suất và báo cáo quản trị." },
        { lead: HOW, ja: "日次残高ビュー（GL_DAILY_BALANCES_V）から平残を取り、店番・科目のツリー（FND_TREE_NODE）で親店番・親科目まで合計しました。資産と負債の差額は5999損益勘定として計上しています。", vi: "Lấy số dư bình quân từ 日次残高ビュー（GL_DAILY_BALANCES_V）, cộng dồn lên chi nhánh cha và TK cha theo cây (FND_TREE_NODE). Phần chênh lệch tài sản – nợ được ghi vào TK lãi lỗ 5999." },
      ],
    },
    {
      id: "bip-3",
      tag: "3",
      title: "AUX総勘とERPGL間のリコンサイル（月次残高・原通貨建／円建）",
      paras: [
        { lead: WHAT, ja: "ERPの月末残高を、既存のAUX総勘システムと突き合わせるためのCSVです。外貨のままの原通貨建と、円換算の円建の2種類があります。", vi: "File CSV dùng để đối chiếu số dư cuối tháng của ERP với hệ thống sổ cái AUX cũ. Có 2 loại: theo nguyên tệ (原通貨建) và quy đổi JPY (円建)." },
        { lead: WHY, ja: "ERPとAUXの両方で元帳を持っているため、店番×通貨×科目の残高が一致しているかを毎月確認し、連携漏れや計上誤りを見つけるためです。", vi: "Ngân hàng có sổ cái ở cả ERP và AUX, nên hàng tháng phải kiểm tra số dư theo chi nhánh × tiền tệ × TK có khớp không, để phát hiện lỗi chuyển dữ liệu hoặc hạch toán sai." },
        { lead: HOW, ja: "GL月次残高（GL_BALANCES）から、残高＝期初＋期中（借方−貸方）を計算しました。店番・科目は7桁、通貨は3桁と、コードをAUX側の形式に変換しています。", vi: "Từ GL月次残高（GL_BALANCES）, tính số dư = đầu kỳ + phát sinh (Nợ − Có). Mã được chuyển sang định dạng AUX: chi nhánh và TK 7 số, tiền tệ 3 số." },
      ],
    },
    {
      id: "bip-4",
      tag: "4",
      title: "外貨PL円転（本部）※帳票ではなく仕訳生成BIP",
      paras: [
        { lead: WHAT, ja: "本部（店番0905）で外貨建てに計上された収益・費用を、円に振り替える仕訳を作るBIPです。出力したCSVを仕訳インポート形式（FBDI）でGLに取り込みます。", vi: "Không phải báo cáo, mà là BIP tạo bút toán chuyển thu nhập, chi phí ghi bằng ngoại tệ ở trụ sở (chi nhánh 0905) sang JPY. CSV được import vào GL theo định dạng 仕訳インポート形式（FBDI）." },
        { lead: WHY, ja: "月次決算でPLを円で確定させるため、外貨のPLを取り崩して円のPLに置き換える必要があるためです。", vi: "Trong quyết toán tháng, cần chốt P/L bằng JPY, nên phải xóa P/L ngoại tệ và thay bằng P/L JPY." },
        { lead: HOW, ja: "GL月次残高（GL_BALANCES）から対象科目（配賦ツリーの親PA24配下）の外貨の期中額と円換算額を取得しました。外貨PLの貸借反転と、相手の通貨振替勘定（外貨建5598／円建5596）の仕訳行を生成しています。", vi: "Từ GL月次残高（GL_BALANCES）, lấy phát sinh ngoại tệ và số quy đổi JPY của các TK đối tượng (TK con thuộc nút PA24 của cây phân bổ). Sau đó tạo các dòng bút toán: đảo Nợ/Có P/L ngoại tệ, đối ứng vào TK chuyển đổi tiền tệ (5598 ngoại tệ / 5596 JPY)." },
      ],
    },
    {
      id: "bip-5",
      tag: "5",
      title: "移行振替前後仕訳サマリ突合",
      paras: [
        { lead: WHAT, ja: "データ移行時の振替仕訳について、振替前（断面1）と振替後（断面2）の仕訳金額を突き合わせる帳票です。通貨と勘定組合せの全セグメント（会社・店番・科目・補助科目・仕訳区分・関係会社など10個）の組み合わせごとに、借方・貸方・借貸差を並べて出します。差異がある行には「差異あり」フラグを立てます。", vi: "Báo cáo đối chiếu số tiền bút toán chuyển khoản khi di chuyển dữ liệu, giữa trước khi chuyển (断面1) và sau khi chuyển (断面2). Báo cáo xuất Nợ, Có, chênh lệch Nợ − Có của từng bên theo tiền tệ và tổ hợp đủ 10 segment (công ty, chi nhánh, TK, TK phụ, phân loại bút toán, công ty liên quan…). Dòng nào lệch thì gắn cờ \"差異あり\"." },
        { lead: WHY, ja: "移行データを振替で取り込んだ後、金額が漏れたり二重になったりしていないかを、セグメント単位で確認する必要があるためです。", vi: "Sau khi nạp dữ liệu di chuyển bằng bút toán chuyển khoản, cần kiểm tra theo từng segment xem số tiền có bị sót hay bị trùng không." },
        { lead: HOW, ja: "仕訳明細（GL_JE_LINES）を、仕訳バッチ（GL_JE_BATCHES）の作成日時（DATE_CREATED）の範囲で断面1・断面2に分けて集計しました。片方にしかない組み合わせも出るように、両方のキーを和集合（UNION）してから外部結合（LEFT OUTER JOIN）しています。パラメータで「差異ありのみ出力」も選べます。", vi: "Cộng 仕訳明細（GL_JE_LINES）, chia thành 断面1 và 断面2 theo khoảng 作成日時（DATE_CREATED） của 仕訳バッチ（GL_JE_BATCHES）. Để không mất các tổ hợp chỉ có ở một bên, tôi gộp khóa của cả hai bằng 和集合（UNION） rồi mới nối bằng 外部結合（LEFT OUTER JOIN）. Có tham số để chỉ xuất các dòng lệch." },
      ],
    },
    {
      id: "bip-6",
      tag: "6",
      title: "仕訳明細一覧",
      paras: [
        { lead: WHAT, ja: "条件に合う仕訳を明細1行ずつ一覧で出す帳票です。元帳・会計期間（通常／調整）・会計日の範囲・店番・転記ステータス・仕訳ソース・仕訳カテゴリで絞り込みます。各行に、バッチ名・仕訳名・勘定組合せの全セグメントとその名称・入力通貨額・円貨額・最終更新日時を出します。", vi: "Báo cáo liệt kê từng dòng bút toán thỏa điều kiện. Lọc theo sổ cái, kỳ kế toán (thường / điều chỉnh), khoảng ngày kế toán, chi nhánh, trạng thái post, nguồn bút toán, loại bút toán. Mỗi dòng xuất tên batch, tên bút toán, đủ các segment cùng tên, số tiền nguyên tệ, số tiền JPY và ngày giờ cập nhật cuối." },
        { lead: WHY, ja: "特定の期間や店番で「どんな仕訳が入っているか」を一覧で確認し、調査や照合に使うためです。標準画面では1件ずつしか見られないためです。", vi: "Để xem một danh sách các bút toán đã nhập trong một kỳ hay một chi nhánh, phục vụ điều tra và đối chiếu, vì màn hình chuẩn chỉ xem được từng bút toán một." },
        { lead: HOW, ja: "仕訳明細（GL_JE_LINES）を仕訳ヘッダ（GL_JE_HEADERS）・仕訳バッチ（GL_JE_BATCHES）・勘定組合せ（GL_CODE_COMBINATIONS）と結合しました。店番はパラメータの親店番から店番ツリー（FND_TREE_NODE）を階層展開し、配下の全店を対象にしています。ソース名・カテゴリ名は翻訳テーブル（_TL）から取りました。最終更新日時はUTCから日本時間に変換しています。", vi: "Nối 仕訳明細（GL_JE_LINES） với 仕訳ヘッダ（GL_JE_HEADERS）, 仕訳バッチ（GL_JE_BATCHES）, 勘定組合せ（GL_CODE_COMBINATIONS）. Chi nhánh được lấy bằng cách trải cây 店番ツリー（FND_TREE_NODE） từ chi nhánh cha nhập ở tham số, lấy toàn bộ chi nhánh con. Tên nguồn và loại bút toán lấy từ bảng dịch (_TL). Ngày giờ cập nhật cuối được đổi từ UTC sang giờ Nhật." },
      ],
    },
    {
      id: "bip-7",
      tag: "7",
      title: "仕訳詳細レポート",
      paras: [
        { lead: WHAT, ja: "1件の仕訳を、伝票の形で出力する帳票です。ヘッダに元帳名・バッチ名・会計期間・カテゴリ・仕訳名・仕訳ID・作成日時・最終更新日時を出します。明細に、勘定組合せをハイフンでつないだコードとその名称、円貨・外貨の借方・貸方、合計を出します。", vi: "Báo cáo in một bút toán dưới dạng chứng từ. Phần header có tên sổ cái, tên batch, kỳ kế toán, loại bút toán, tên bút toán, ID, ngày tạo, ngày cập nhật cuối. Phần chi tiết có mã tổ hợp TK nối bằng dấu gạch kèm tên, số tiền Nợ/Có theo JPY và ngoại tệ, và dòng tổng." },
        { lead: WHY, ja: "1つの仕訳の内容を紙やPDFで確認・保管するためです。証跡や、担当者が伝票単位でチェックするときに使います。", vi: "Để xem và lưu nội dung của một bút toán ra giấy hoặc PDF, dùng làm chứng từ hoặc khi người phụ trách kiểm tra theo từng chứng từ." },
        { lead: HOW, ja: "会計基準から参照コード（FND_LOOKUP_VALUES）で対象元帳を決め、会計日・期間・ステータス・ソース・カテゴリで候補を絞りました。その候補を「仕訳ID：摘要」のリストで選ばせ、選んだ仕訳IDで仕訳バッチ（GL_JE_BATCHES）・ヘッダ（GL_JE_HEADERS）・明細（GL_JE_LINES）を取得しています。金額は通貨マスタ（FND_CURRENCIES）の精度で書式化し、日時はUTCから日本時間に変換しました。", vi: "Xác định sổ cái đối tượng từ chuẩn kế toán qua 参照コード（FND_LOOKUP_VALUES）, rồi lọc ứng viên theo ngày kế toán, kỳ, trạng thái, nguồn, loại bút toán. Người dùng chọn từ danh sách \"仕訳ID：摘要\", rồi dùng 仕訳ID đã chọn để lấy dữ liệu từ 仕訳バッチ（GL_JE_BATCHES）, ヘッダ（GL_JE_HEADERS）, 明細（GL_JE_LINES）. Số tiền format theo 精度 của 通貨マスタ（FND_CURRENCIES）, ngày giờ đổi từ UTC sang giờ Nhật." },
      ],
    },
  ],
};

const MAKE: MsTab = {
  id: "make",
  ja: "開発・UT",
  vi: "Cách làm BIP & UT",
  blocks: [
    {
      id: "make-ut",
      tag: "MAKE UT",
      title: "UTテストケースの作成",
      paras: [
        { ja: "UTテストケースを作成する際は、まず設計書をもとに、出力項目や抽出条件、計算ロジックを確認します。" },
        { ja: "次に、網羅性、同値分割、境界値、正常系・異常系、条件の組み合わせなどの観点からテストパターンを洗い出します。" },
        { ja: "その後、洗い出したパターンをTest Matrixに整理し、各テストケースの入力データ、実行条件、期待結果を定義します。" },
        { ja: "次に、BIP帳票の出力内容に応じて、例えば残高を確認する帳票であれば残高データ、仕訳を確認する帳票であれば仕訳データを取得できるように、OTBIの分析を新規作成または修正します。" },
        { ja: "取得したデータをExcelの関数で加工・集計し、期待値を算出します。" },
        { ja: "最後に、BIP帳票を出力して期待値と突合し、金額や件数、各項目に差異がないか確認します。結果と証跡を記録し、問題があれば原因調査・修正・再テストを行います。" },
      ],
    },
    {
      id: "make-bip",
      tag: "MAKE BIP",
      title: "BIP帳票の開発手順",
      paras: [
        { ja: "1. まず、業務要件や設計書を確認し、帳票の出力内容、フォーマット、抽出条件などを把握します。" },
        { ja: "2. 個人的に重要だと考えているのは、開発を始める前に、必ずプロジェクトの開発標準を確認することです。コーディング規約や実装ルールを把握し、チーム内で統一された品質の高い開発を行うためです。" },
        { ja: "3. 開発標準を把握したうえで、Data Setの作成、SQLの実装、Parameterの設定を行います。その後、FBDIでテストデータを投入し、取得したデータが業務要件を満たしているか確認します。期待どおりの結果にならない場合は、Data Model側に問題があるのか、環境の設定に問題があるのかを切り分けて調査します。" },
        { ja: "現在参画しているプロジェクトでは、当初、環境にデータがなく、環境設定もまだ完全には整っていませんでした。そのため、一部の条件を一時的に外して先に確認できる部分から検証したり、Web開発の経験を活かしてDummy Dataを自分で用意したりするなど、工夫しながら進めました。" },
        { ja: "4. 次に、Templateを作成して帳票のLayoutを設計し、各データ項目を設計書どおりにマッピングします。" },
        { ja: "5. 最後に、実際にReportを出力し、期待どおりの結果になっているかを確認したうえで、必要に応じて修正します。" },
      ],
    },
  ],
  glossary: [
    { ja: "網羅性", kana: "もうらせい" },
    { ja: "同値分割", kana: "どうちぶんかつ" },
    { ja: "境界値", kana: "きょうかいち" },
    { ja: "照合", kana: "しょうごう", vi: "Đối chiếu" },
    { ja: "算出", kana: "さんしゅつ", vi: "Tính toán ra" },
    { ja: "証跡", kana: "しょうせき", vi: "Bằng chứng, evidence" },
  ],
};

const QA: MsTab = {
  id: "qa",
  ja: "想定Q&A",
  vi: "Hỏi đáp",
  blocks: [
    {
      id: "qa-erp",
      ask: "Chuyển sang ERP",
      paras: [
        { ja: "生成AIが急速に発展する中で、今後は技術力だけでなく、金融や会計などの専門的な業務知識を身につけることが重要だと考えました。ERPは一般的なWebやアプリケーション開発と比べて、業務知識や業務への深い理解が求められるため、AIによる代替が比較的進みにくい分野だと考え、ERP分野に挑戦しました。" },
      ],
    },
    {
      id: "qa-tool",
      ask: "Tool",
      paras: [
        { ja: "このツールは、Windows PowerShellを使って自主開発した仕訳データの自動生成ツールです。" },
        { ja: "本案件では、チューニングやパフォーマンス改善のために、大量の仕訳データを登録する必要がありました。しかし、手作業で大量のFBDIファイルを作成・修正するのは時間と手間がかかります。" },
        { ja: "そこで、サンプルCSVをもとに、指定した件数の仕訳データを自動生成できるPowerShellスクリプトを開発しました。" },
        { ja: "使い方は、サンプルファイルを用意し、生成したい件数（例えば5万件、10万件）を指定して実行するだけです。これにより、大量のテストデータを効率よく準備できるようになりました。" },
      ],
    },
    {
      id: "qa-verify",
      ask: "tạo BIP帳票 để phục vụ kiểm chứng",
      paras: [
        { ja: "設定定義書を一から作成した経験はありませんが、これまでの案件では、設定定義書の内容確認や修正のサポートを担当していました。" },
        { ja: "また、設定定義書と実際の出力結果を比較し、項目や値が定義どおりに出力されているかを確認するための検証・突合ファイルを作成していました。" },
        { ja: "そのほか、検証用のBIP帳票やテストケースの作成、出力結果の確認なども行っていました。" },
      ],
    },
    {
      id: "qa-scenario",
      ask: "test scenario được không",
      paras: [
        { ja: "これまでの開発案件で、単体テストから結合テストまで、さまざまなテストケースやテストシナリオの作成、検証作業を経験しています。また、検証用のBIP帳票やOTBI分析の作成経験もあります。そのため、今回の結合テスト業務についても、早くキャッチアップして対応できると考えています。" },
      ],
    },
    {
      id: "qa-module",
      ask: "có kinh nghiệm các module khác không",
      paras: [
        {
          ja: "実務経験としては、主にGLモジュールを担当していました。その他のモジュールについては、実務経験がまだ限られていますが、Oracle Fusion Cloud ERPの基本的な操作やテスト・検証の経験はありますので、新しいモジュールについても早くキャッチアップできるよう努めます。",
          notes: [{ ja: "努めます", kana: "つとめます" }],
        },
      ],
    },
  ],
};

export const ERP_TABS: MsTab[] = [SELF, CAREER, BIP, MAKE, QA];
