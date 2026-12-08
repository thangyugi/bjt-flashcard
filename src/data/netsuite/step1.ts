import type { Deck } from "./types";

/** NetSuite_開発者研修_Step1_セルフカスタマイズ_1.pptx */
export const STEP1: Deck = {
  slug: "step-1",
  tab: ["Step 1 セルフカスタマイズ", "Step 1 Tự tùy biến"],
  step: "1",
  file: "NetSuite_開発者研修_Step1_セルフカスタマイズ_1.pptx",
  image: "/netsuite/step1.webp",
  cover: {
    kicker: ["STEP 1", "STEP 1"],
    title: ["セルフカスタマイズ", "Tự tùy biến (Self-customize)"],
    sub: [
      "SuiteScriptを使わず、標準設定で実現する",
      "Thực hiện bằng thiết lập chuẩn, không dùng SuiteScript",
    ],
    lines: [
      ["60分で理解・操作・確認まで", "Hiểu · thao tác · kiểm tra trong 60 phút"],
      ["NetSuite 開発者研修", "Khóa đào tạo lập trình viên NetSuite"],
    ],
    credit: [
      "Visual on this slide was generated with Microsoft Copilot.",
      "Hình ảnh trên slide này được tạo bằng Microsoft Copilot.",
    ],
  },
  slides: [
    {
      title: ["本講座のゴールと進め方", "Mục tiêu và cách tiến hành buổi học"],
      sub: ["講義・デモ・ミニ演習を1コマで完結", "Giảng · demo · bài tập nhỏ gói gọn trong một buổi"],
      layout: "split",
      blocks: [
        {
          kind: "list",
          label: ["到達目標", "Mục tiêu cần đạt"],
          items: [
            ["標準設定を優先する理由を説明できる", "Giải thích được lý do ưu tiên thiết lập chuẩn"],
            ["フォームとカスタムフィールドを設定できる", "Thiết lập được form và custom field"],
            [
              "カスタムリストとレコードを使い分けられる",
              "Biết khi nào dùng custom list, khi nào dùng custom record",
            ],
            [
              "保存検索で抽出・一覧・集計を設計できる",
              "Thiết kế được việc lọc · liệt kê · tổng hợp bằng Saved Search",
            ],
          ],
        },
        {
          kind: "timeline",
          label: ["60分の流れ", "Trình tự 60 phút"],
          items: [
            { t: ["0-5分", "0–5 phút"], label: ["Step 0振り返り", "Ôn lại Step 0"] },
            { t: ["5-15分", "5–15 phút"], label: ["方式選定の考え方", "Cách nghĩ khi chọn phương án"] },
            { t: ["15-25分", "15–25 phút"], label: ["フォーム・フィールド", "Form · field"] },
            { t: ["25-35分", "25–35 phút"], label: ["リスト・レコード", "List · record"] },
            { t: ["35-47分", "35–47 phút"], label: ["保存検索", "Saved Search"] },
            { t: ["47-60分", "47–60 phút"], label: ["デモ・判断演習", "Demo · bài tập ra quyết định"] },
          ],
        },
      ],
    },
    {
      title: ["Step 0の振り返り", "Ôn lại Step 0"],
      sub: ["セルフカスタマイズの前提となる基本構造", "Cấu trúc cơ bản — tiền đề của tự tùy biến"],
      blocks: [
        {
          kind: "flow",
          items: [
            { n: "1", h: ["レコード", "Record"], body: ["データの基本単位", "Đơn vị cơ bản của dữ liệu"] },
            { n: "2", h: ["フォーム", "Form"], body: ["入力・表示画面", "Màn hình nhập liệu / hiển thị"] },
            { n: "3", h: ["ロール", "Role"], body: ["業務上の役割", "Vai trò nghiệp vụ"] },
            { n: "4", h: ["権限", "Quyền"], body: ["操作範囲を制御", "Điều khiển phạm vi thao tác"] },
          ],
        },
        {
          kind: "note",
          body: [
            "Step 1では、この構造へ標準設定で項目・選択肢・一覧を追加する",
            "Ở Step 1, ta thêm trường · lựa chọn · danh sách vào cấu trúc này bằng thiết lập chuẩn",
          ],
        },
      ],
    },
    {
      title: ["セルフカスタマイズとは", "Tự tùy biến là gì"],
      sub: [
        "コードを書かず、管理画面の設定で業務要件に対応する",
        "Đáp ứng yêu cầu nghiệp vụ bằng thiết lập trên màn hình quản trị, không viết code",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["メリット", "Ưu điểm"],
              body: [
                [
                  "設定内容が可視化され、変更・引継ぎがしやすい",
                  "Nội dung thiết lập nhìn thấy được, dễ thay đổi và bàn giao",
                ],
              ],
            },
            {
              h: ["保守性", "Tính dễ bảo trì"],
              body: [
                [
                  "スクリプト障害やAPI変更の影響を受けにくい",
                  "Ít bị ảnh hưởng bởi lỗi script hay thay đổi API",
                ],
              ],
            },
            {
              h: ["適合範囲", "Phạm vi phù hợp"],
              body: [
                [
                  "項目追加、画面調整、データ保持、抽出・集計に強い",
                  "Mạnh ở thêm trường, chỉnh màn hình, lưu dữ liệu, lọc · tổng hợp",
                ],
              ],
            },
            {
              h: ["限界", "Giới hạn"],
              body: [
                [
                  "複雑な条件分岐、自動処理、外部連携は別方式を検討",
                  "Rẽ nhánh điều kiện phức tạp, xử lý tự động, liên kết bên ngoài thì cân nhắc phương án khác",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["実現方法の判断順序", "Thứ tự cân nhắc cách thực hiện"],
      sub: [
        "要件に対して、保守しやすい方式から検討する",
        "Với mỗi yêu cầu, xem xét từ phương án dễ bảo trì trước",
      ],
      blocks: [
        {
          kind: "flow",
          items: [
            { n: "1", h: ["標準機能", "Chức năng chuẩn"], body: ["既存設定で対応", "Xử lý bằng thiết lập sẵn có"] },
            { n: "2", h: ["カスタマイズ", "Tùy biến"], body: ["項目・フォーム・検索", "Trường · form · tìm kiếm"] },
            { n: "3", h: ["SuiteFlow", "SuiteFlow"], body: ["承認・自動更新", "Phê duyệt · cập nhật tự động"] },
            { n: "4", h: ["SuiteScript", "SuiteScript"], body: ["複雑な制御・処理", "Điều khiển · xử lý phức tạp"] },
          ],
        },
        {
          kind: "note",
          body: [
            "外部連携が必要な場合はSuiteTalk REST/SOAPやRESTletも比較する",
            "Khi cần liên kết bên ngoài, so sánh thêm SuiteTalk REST/SOAP và RESTlet",
          ],
        },
      ],
    },
    {
      title: ["トランザクションフォーム", "Transaction Form"],
      sub: ["利用者が迷わず入力できる画面へ整える", "Chỉnh màn hình để người dùng nhập liệu mà không bối rối"],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["項目表示", "Hiển thị trường"],
              body: [["業務に不要な項目を非表示にする", "Ẩn các trường không cần cho nghiệp vụ"]],
            },
            {
              h: ["必須設定", "Thiết lập bắt buộc"],
              body: [
                [
                  "入力漏れを防ぐ。例外業務がないか確認する",
                  "Ngăn bỏ sót khi nhập. Kiểm tra xem có nghiệp vụ ngoại lệ không",
                ],
              ],
            },
            {
              h: ["配置・タブ", "Bố trí · tab"],
              body: [["業務順に並べ、関連項目をまとめる", "Sắp theo trình tự nghiệp vụ, gom các trường liên quan"]],
            },
            {
              h: ["フォーム選択", "Chọn form"],
              body: [
                [
                  "ロール別・取引別に優先フォームを設定する",
                  "Thiết lập form ưu tiên theo từng role, từng loại giao dịch",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["カスタムフィールド", "Custom Field"],
      sub: [
        "標準・カスタムレコードへ管理項目を追加する",
        "Thêm trường quản lý vào record chuẩn / record tùy biến",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["種類", "Loại"],
              body: [
                [
                  "エンティティ、品目、トランザクション本文／列、CRM等",
                  "Entity, mặt hàng (item), transaction body / column, CRM…",
                ],
              ],
            },
            {
              h: ["データ型", "Kiểu dữ liệu"],
              body: [
                [
                  "自由形式テキスト、日付、チェックボックス、List/Record等",
                  "Free-form text, ngày, checkbox, List/Record…",
                ],
              ],
            },
            {
              h: ["適用先", "Nơi áp dụng"],
              body: [
                [
                  "対象トランザクション・フォーム・子会社等を限定",
                  "Giới hạn transaction · form · công ty con… được áp dụng",
                ],
              ],
            },
            {
              h: ["運用影響", "Ảnh hưởng vận hành"],
              body: [
                [
                  "CSV、保存検索、SuiteFlow、SuiteScriptで参照される",
                  "Được tham chiếu từ CSV, Saved Search, SuiteFlow, SuiteScript",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["フィールド作成時の設計ポイント", "Điểm thiết kế khi tạo field"],
      sub: [
        "後から変更しにくい項目ほど、作成前に用途を明確にする",
        "Trường càng khó đổi về sau thì càng phải làm rõ mục đích trước khi tạo",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["ID・名称", "ID · tên"],
              body: [
                [
                  "スクリプトIDは命名規則を統一し、表示名は利用者目線にする",
                  "Thống nhất quy tắc đặt Script ID; tên hiển thị theo góc nhìn người dùng",
                ],
              ],
            },
            {
              h: ["型と初期値", "Kiểu và giá trị mặc định"],
              body: [
                [
                  "将来の検索・集計・連携を考えてデータ型を選ぶ",
                  "Chọn kiểu dữ liệu có tính đến tìm kiếm · tổng hợp · liên kết sau này",
                ],
              ],
            },
            {
              h: ["保存値", "Giá trị lưu"],
              body: [
                [
                  "動的表示か保存値かで、検索や履歴の扱いが変わる",
                  "Hiển thị động hay lưu giá trị sẽ làm thay đổi cách xử lý tìm kiếm và lịch sử",
                ],
              ],
            },
            {
              h: ["権限・表示", "Quyền · hiển thị"],
              body: [
                [
                  "対象ロール、フォーム、部門・子会社の範囲を確認",
                  "Kiểm tra phạm vi role, form, bộ phận · công ty con áp dụng",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["カスタムリスト", "Custom List"],
      sub: [
        "共通の選択肢を一元管理し、入力値を統一する",
        "Quản lý tập trung các lựa chọn dùng chung, thống nhất giá trị nhập",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["適した例", "Ví dụ phù hợp"],
              body: [
                [
                  "申請区分、優先度、案件区分、処理ステータス",
                  "Loại đơn đề nghị, độ ưu tiên, phân loại vụ việc, trạng thái xử lý",
                ],
              ],
            },
            {
              h: ["利点", "Lợi ích"],
              body: [
                [
                  "表記揺れを防ぎ、検索・集計条件を安定させる",
                  "Tránh cách ghi không thống nhất, giúp điều kiện tìm kiếm · tổng hợp ổn định",
                ],
              ],
            },
            {
              h: ["項目連携", "Liên kết với trường"],
              body: [
                [
                  "List/Record型のカスタムフィールドから参照する",
                  "Được tham chiếu từ custom field kiểu List/Record",
                ],
              ],
            },
            {
              h: ["注意点", "Điểm cần chú ý"],
              body: [
                [
                  "複数属性や親子関係が必要ならカスタムレコードを検討",
                  "Nếu cần nhiều thuộc tính hoặc quan hệ cha-con thì cân nhắc custom record",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["カスタムレコード", "Custom Record"],
      sub: [
        "業務固有の管理データを構造化して保持する",
        "Lưu dữ liệu quản lý đặc thù của nghiệp vụ theo dạng có cấu trúc",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["適した例", "Ví dụ phù hợp"],
              body: [
                [
                  "契約条件、店舗設定、連携先コード、料金テーブル",
                  "Điều kiện hợp đồng, thiết lập cửa hàng, mã đối tác liên kết, bảng giá",
                ],
              ],
            },
            {
              h: ["フィールド", "Field"],
              body: [
                [
                  "複数の属性、日付、参照先、ステータスを保持",
                  "Lưu nhiều thuộc tính, ngày, đối tượng tham chiếu, trạng thái",
                ],
              ],
            },
            {
              h: ["関係", "Quan hệ"],
              body: [
                [
                  "親子関係や標準レコードへの参照を設定できる",
                  "Thiết lập được quan hệ cha-con và tham chiếu tới record chuẩn",
                ],
              ],
            },
            {
              h: ["アクセス", "Truy cập"],
              body: [
                [
                  "権限、所有者、外部アクセス、検索公開範囲を設計",
                  "Thiết kế quyền, chủ sở hữu, truy cập từ bên ngoài, phạm vi công khai khi tìm kiếm",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["リストとレコードの使い分け", "Phân biệt dùng list và record"],
      sub: ["必要なデータ構造と運用で判断する", "Quyết định dựa trên cấu trúc dữ liệu cần có và cách vận hành"],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["カスタムリスト", "Custom List"],
              body: [
                [
                  "単純な選択肢。値そのもの以外の属性を持たない",
                  "Lựa chọn đơn giản. Không có thuộc tính nào ngoài chính giá trị",
                ],
              ],
            },
            {
              h: ["カスタムレコード", "Custom Record"],
              body: [
                [
                  "複数項目、履歴、参照関係、権限制御が必要",
                  "Cần nhiều trường, lịch sử, quan hệ tham chiếu, kiểm soát quyền",
                ],
              ],
            },
            {
              h: ["判断例", "Ví dụ quyết định"],
              body: [["「新規・継続・更新」だけならリスト", "Nếu chỉ là “Mới · Tiếp tục · Gia hạn” thì dùng list"]],
            },
            {
              h: ["判断例", "Ví dụ quyết định"],
              body: [
                [
                  "区分ごとに責任者・有効期間・コードを持つならレコード",
                  "Nếu mỗi loại có người phụ trách · thời hạn hiệu lực · mã riêng thì dùng record",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["保存検索", "Saved Search"],
      sub: [
        "条件抽出・一覧・集計・監視を標準機能で実現する",
        "Thực hiện lọc theo điều kiện · liệt kê · tổng hợp · giám sát bằng chức năng chuẩn",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["条件", "Điều kiện (Criteria)"],
              body: [
                [
                  "対象を絞る。メインラインや税ライン等の扱いに注意",
                  "Thu hẹp đối tượng. Chú ý cách xử lý Main Line, Tax Line…",
                ],
              ],
            },
            {
              h: ["結果", "Kết quả (Results)"],
              body: [
                ["表示列、式、並び順、強調表示を設計", "Thiết kế cột hiển thị, công thức, thứ tự sắp xếp, tô nổi bật"],
              ],
            },
            {
              h: ["利用", "Sử dụng"],
              body: [
                [
                  "ダッシュボード、リマインダー、CSV、メール通知に展開",
                  "Triển khai ra dashboard, reminder, CSV, thông báo email",
                ],
              ],
            },
            {
              h: ["再利用", "Tái sử dụng"],
              body: [
                [
                  "SuiteScriptのN/searchから保存検索を呼び出せる",
                  "Có thể gọi Saved Search từ N/search của SuiteScript",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["要件例｜販売注文に案件区分を追加", "Ví dụ yêu cầu｜Thêm phân loại vụ việc vào đơn bán hàng"],
      sub: ["標準設定を組み合わせて一連の要件を実現", "Kết hợp các thiết lập chuẩn để đáp ứng một chuỗi yêu cầu"],
      blocks: [
        {
          kind: "flow",
          items: [
            { n: "1", h: ["リスト", "List"], body: ["新規・継続・更新", "Mới · Tiếp tục · Gia hạn"] },
            { n: "2", h: ["フィールド", "Field"], body: ["取引本文へ追加", "Thêm vào phần thân giao dịch"] },
            { n: "3", h: ["フォーム", "Form"], body: ["入力位置を調整", "Điều chỉnh vị trí nhập"] },
            { n: "4", h: ["保存検索", "Saved Search"], body: ["区分別に抽出・集計", "Lọc · tổng hợp theo phân loại"] },
          ],
        },
        {
          kind: "note",
          body: [
            "単純な選択・表示・抽出であればSuiteScriptは不要",
            "Nếu chỉ là chọn · hiển thị · lọc đơn giản thì không cần SuiteScript",
          ],
        },
      ],
    },
    {
      title: ["ミニ演習｜案件区分を追加する", "Bài tập nhỏ｜Thêm phân loại vụ việc"],
      sub: ["講師デモと受講者の確認ポイント", "Demo của giảng viên và các điểm học viên cần kiểm tra"],
      layout: "split",
      blocks: [
        {
          kind: "steps",
          label: ["操作手順", "Các bước thao tác"],
          items: [
            [
              "「新規・継続・更新」のカスタムリストを作成",
              "Tạo custom list “Mới · Tiếp tục · Gia hạn”",
            ],
            [
              "販売注文用のトランザクション本文フィールドを作成",
              "Tạo transaction body field dùng cho đơn bán hàng",
            ],
            ["対象フォームへ項目を配置", "Đặt trường vào form đối tượng"],
            ["テスト用販売注文で値を登録", "Nhập giá trị trên một đơn bán hàng dùng để test"],
            ["保存検索の結果列へ案件区分を追加", "Thêm phân loại vụ việc vào cột kết quả của Saved Search"],
            ["条件指定して正しく抽出できることを確認", "Đặt điều kiện và xác nhận lọc ra đúng"],
          ],
        },
        {
          kind: "list",
          soft: true,
          label: ["確認ポイント", "Điểm kiểm tra"],
          items: [
            ["スクリプトIDの命名", "Cách đặt Script ID"],
            ["対象トランザクション", "Transaction đối tượng"],
            ["フォームへの表示", "Hiển thị trên form"],
            ["権限と利用ロール", "Quyền và role sử dụng"],
            ["検索のメインライン条件", "Điều kiện Main Line của tìm kiếm"],
          ],
        },
      ],
    },
    {
      title: ["理解度チェック", "Kiểm tra mức độ hiểu bài"],
      sub: ["まず回答し、その後に講師が解説します", "Hãy trả lời trước, sau đó giảng viên sẽ giải thích"],
      blocks: [
        {
          kind: "quiz",
          items: [
            {
              q: [
                "単純な選択肢はリストとレコードのどちらが適切ですか？",
                "Với lựa chọn đơn giản, list hay record phù hợp hơn?",
              ],
              label: ["講師用回答", "Đáp án cho giảng viên"],
              a: ["通常はカスタムリスト", "Thông thường là custom list"],
            },
            {
              q: [
                "保存検索で販売注文を1伝票1行にする際、何を確認しますか？",
                "Khi muốn Saved Search hiện mỗi đơn bán hàng thành 1 dòng, cần kiểm tra gì?",
              ],
              label: ["講師用回答", "Đáp án cho giảng viên"],
              a: ["メインライン条件や明細行の重複", "Điều kiện Main Line và việc trùng lặp dòng chi tiết"],
            },
            {
              q: [
                "SuiteScriptを検討するのはどのようなケースですか？",
                "Trường hợp nào thì nên cân nhắc SuiteScript?",
              ],
              label: ["講師用回答", "Đáp án cho giảng viên"],
              a: [
                "複雑な制御・自動処理・標準設定で不足する場合",
                "Khi cần điều khiển phức tạp, xử lý tự động, hoặc thiết lập chuẩn không đủ",
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["まとめ", "Tổng kết"],
      sub: [
        "本日の要点を業務・開発判断につなげる",
        "Gắn các điểm chính hôm nay với quyết định nghiệp vụ và phát triển",
      ],
      blocks: [
        {
          kind: "points",
          items: [
            [
              "要件は標準機能、カスタマイズ、SuiteFlow、SuiteScriptの順に検討する",
              "Xem xét yêu cầu theo thứ tự: chức năng chuẩn → tùy biến → SuiteFlow → SuiteScript",
            ],
            [
              "フィールドは型・適用先・保存値・権限を設計してから作成する",
              "Chỉ tạo field sau khi đã thiết kế kiểu · nơi áp dụng · giá trị lưu · quyền",
            ],
            [
              "単純な選択肢はリスト、複数属性を持つデータはレコードを使う",
              "Lựa chọn đơn giản dùng list, dữ liệu có nhiều thuộc tính dùng record",
            ],
            [
              "保存検索は抽出・一覧・集計・監視の共通基盤になる",
              "Saved Search là nền tảng chung cho lọc · liệt kê · tổng hợp · giám sát",
            ],
          ],
        },
        {
          kind: "note",
          dark: true,
          body: [
            "次回 Step 2：SuiteScript 2.1とN/record・N/search・N/logの基礎へ進む",
            "Buổi sau Step 2: chuyển sang SuiteScript 2.1 và nền tảng N/record · N/search · N/log",
          ],
        },
      ],
    },
  ],
};
