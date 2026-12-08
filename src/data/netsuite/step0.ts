import type { Deck } from "./types";

/** NetSuite_開発者研修_Step0_基本操作_標準機能_1.pptx */
export const STEP0: Deck = {
  slug: "step-0",
  tab: ["Step 0 基本操作・標準機能", "Step 0 Thao tác cơ bản"],
  step: "0",
  file: "NetSuite_開発者研修_Step0_基本操作_標準機能_1.pptx",
  image: "/netsuite/step0.webp",
  cover: {
    kicker: ["STEP 0", "STEP 0"],
    title: ["NetSuite基本操作・標準機能", "Thao tác cơ bản · Chức năng chuẩn của NetSuite"],
    sub: ["開発の前提となる基本構造を理解する", "Hiểu cấu trúc cơ bản — tiền đề cho việc phát triển"],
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
            ["レコードとフォームの違いを説明できる", "Giải thích được sự khác nhau giữa record và form"],
            ["ユーザー・ロール・権限の関係を説明できる", "Giải thích được quan hệ giữa user · role · quyền"],
            [
              "トランザクションのヘッダ・明細を識別できる",
              "Phân biệt được header và dòng chi tiết của transaction",
            ],
            ["変更時の影響範囲と必要権限を確認できる", "Kiểm tra được phạm vi ảnh hưởng và quyền cần thiết khi thay đổi"],
          ],
        },
        {
          kind: "timeline",
          label: ["60分の流れ", "Trình tự 60 phút"],
          items: [
            { t: ["0-5分", "0–5 phút"], label: ["目的・到達目標", "Mục đích · mục tiêu cần đạt"] },
            { t: ["5-15分", "5–15 phút"], label: ["全体像と基本操作", "Toàn cảnh và thao tác cơ bản"] },
            { t: ["15-25分", "15–25 phút"], label: ["レコードとフォーム", "Record và form"] },
            { t: ["25-37分", "25–37 phút"], label: ["ロールと権限", "Role và quyền"] },
            { t: ["37-49分", "37–49 phút"], label: ["トランザクション", "Transaction"] },
            { t: ["49-60分", "49–60 phút"], label: ["デモ・確認問題", "Demo · câu hỏi kiểm tra"] },
          ],
        },
      ],
    },
    {
      title: ["NetSuiteの全体像", "Toàn cảnh NetSuite"],
      sub: ["業務機能はレコードを中心につながる", "Các chức năng nghiệp vụ liên kết với nhau xoay quanh record"],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["会計", "Kế toán"],
              body: [
                [
                  "仕訳・勘定科目・会計期間を基盤に財務情報を管理",
                  "Quản lý thông tin tài chính dựa trên bút toán, tài khoản kế toán và kỳ kế toán",
                ],
              ],
            },
            {
              h: ["販売", "Bán hàng"],
              body: [
                [
                  "顧客・販売注文・出荷・請求を連続した取引として管理",
                  "Quản lý khách hàng · đơn bán hàng · xuất hàng · hóa đơn như một chuỗi giao dịch liên tục",
                ],
              ],
            },
            {
              h: ["購買", "Mua hàng"],
              body: [
                [
                  "仕入先・発注・受領・請求を一連のプロセスとして管理",
                  "Quản lý nhà cung cấp · đặt hàng · nhận hàng · hóa đơn như một quy trình liền mạch",
                ],
              ],
            },
            {
              h: ["在庫", "Tồn kho"],
              body: [
                [
                  "品目・ロケーション・在庫移動・在庫評価を管理",
                  "Quản lý mặt hàng · địa điểm (location) · di chuyển kho · định giá tồn kho",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["基本画面と操作", "Màn hình và thao tác cơ bản"],
      sub: [
        "利用できるメニューや表示内容はロールで変わる",
        "Menu có thể dùng và nội dung hiển thị thay đổi theo role",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["センター／ダッシュボード", "Center / Dashboard"],
              body: [
                [
                  "業務に合わせた入口。ポートレット、リマインダー、KPIを配置",
                  "Lối vào theo nghiệp vụ. Bố trí portlet, reminder, KPI",
                ],
              ],
            },
            {
              h: ["グローバル検索", "Global Search (tìm kiếm toàn cục)"],
              body: [
                [
                  "接頭辞や名称を使い、レコードへすばやく移動",
                  "Dùng tiền tố hoặc tên để di chuyển nhanh tới record",
                ],
              ],
            },
            {
              h: ["リスト画面", "Màn hình danh sách (List)"],
              body: [
                [
                  "検索・並べ替え・CSV出力・一括操作の起点",
                  "Điểm xuất phát để tìm kiếm · sắp xếp · xuất CSV · thao tác hàng loạt",
                ],
              ],
            },
            {
              h: ["レコード画面", "Màn hình record"],
              body: [
                [
                  "本文、サブリスト、関連情報、システム情報を確認",
                  "Xem phần thân (body), sublist, thông tin liên quan, thông tin hệ thống",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["レコードとは", "Record là gì"],
      sub: ["NetSuiteが情報を保持する基本単位", "Đơn vị cơ bản mà NetSuite dùng để lưu giữ thông tin"],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["マスターレコード", "Master record"],
              body: [
                [
                  "顧客、仕入先、品目、従業員、勘定科目など",
                  "Khách hàng, nhà cung cấp, mặt hàng, nhân viên, tài khoản kế toán…",
                ],
              ],
            },
            {
              h: ["トランザクション", "Transaction"],
              body: [
                ["販売注文、発注書、請求書、入金など", "Đơn bán hàng, đơn đặt mua, hóa đơn, thu tiền…"],
              ],
            },
            {
              h: ["識別子", "Định danh (ID)"],
              body: [
                [
                  "Internal IDはNetSuite内部、External IDは外部連携・移行で活用",
                  "Internal ID dùng bên trong NetSuite, External ID dùng cho liên kết bên ngoài · chuyển đổi dữ liệu",
                ],
              ],
            },
            {
              h: ["関連付け", "Liên kết"],
              body: [
                [
                  "顧客から販売注文、請求書など関連データへつながる",
                  "Từ khách hàng nối tới dữ liệu liên quan như đơn bán hàng, hóa đơn",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["レコード同士の関係", "Quan hệ giữa các record"],
      sub: [
        "販売プロセスを例に、前後の伝票をたどる",
        "Lấy quy trình bán hàng làm ví dụ, lần theo các chứng từ trước và sau",
      ],
      blocks: [
        {
          kind: "flow",
          items: [
            { n: "1", h: ["顧客", "Khách hàng"], body: ["取引先マスター", "Master đối tác"] },
            { n: "2", h: ["販売注文", "Đơn bán hàng"], body: ["注文内容を保持", "Lưu nội dung đơn hàng"] },
            { n: "3", h: ["出荷", "Xuất hàng"], body: ["履行内容を記録", "Ghi nhận nội dung thực hiện (fulfillment)"] },
            { n: "4", h: ["請求書", "Hóa đơn"], body: ["売上・債権を計上", "Ghi nhận doanh thu · công nợ phải thu"] },
          ],
        },
        {
          kind: "note",
          body: [
            "前後のレコードを理解すると、変更影響やデータ追跡がしやすくなる",
            "Hiểu các record trước và sau giúp dễ đánh giá ảnh hưởng khi thay đổi và truy vết dữ liệu",
          ],
        },
      ],
    },
    {
      title: ["フォームとは", "Form là gì"],
      sub: [
        "同じレコードでも入力・表示方法を切り替えられる",
        "Cùng một record vẫn có thể chuyển đổi cách nhập liệu / hiển thị",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["表示項目", "Trường hiển thị"],
              body: [
                [
                  "業務に不要な項目を非表示にし、入力ミスを抑える",
                  "Ẩn các trường không cần cho nghiệp vụ, hạn chế nhập sai",
                ],
              ],
            },
            {
              h: ["配置・タブ", "Bố trí · tab"],
              body: [
                [
                  "本文項目やサブリストを業務順に整理する",
                  "Sắp xếp trường phần thân và sublist theo trình tự nghiệp vụ",
                ],
              ],
            },
            {
              h: ["必須設定", "Thiết lập bắt buộc"],
              body: [
                [
                  "入力漏れを防ぐ。ただし業務パターンごとの差異に注意",
                  "Ngăn bỏ sót khi nhập. Tuy nhiên cần chú ý khác biệt giữa các mẫu nghiệp vụ",
                ],
              ],
            },
            {
              h: ["使い分け", "Dùng theo trường hợp"],
              body: [
                [
                  "部門・ロール・取引種別に応じて複数フォームを利用",
                  "Dùng nhiều form tùy theo bộ phận · role · loại giao dịch",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["ユーザー・ロール・権限", "User · Role · Quyền"],
      sub: ["誰が、どの役割で、何を操作できるか", "Ai, với vai trò nào, được thao tác những gì"],
      blocks: [
        {
          kind: "flow",
          items: [
            { n: "1", h: ["ユーザー", "User"], body: ["従業員等にアクセスを付与", "Cấp quyền truy cập cho nhân viên…"] },
            { n: "2", h: ["ロール", "Role"], body: ["業務上の役割と画面構成", "Vai trò nghiệp vụ và cấu trúc màn hình"] },
            { n: "3", h: ["権限", "Quyền"], body: ["対象レコードと操作レベル", "Record đối tượng và mức thao tác"] },
            {
              n: "4",
              h: ["制限", "Giới hạn"],
              body: ["部門・子会社・従業員等の範囲", "Phạm vi theo bộ phận · công ty con · nhân viên…"],
            },
          ],
        },
        {
          kind: "note",
          body: [
            "権限問題は「現在のロール」「権限レベル」「データ制限」の順に確認する",
            "Khi gặp vấn đề về quyền, kiểm tra theo thứ tự: “role hiện tại” → “mức quyền” → “giới hạn dữ liệu”",
          ],
        },
      ],
    },
    {
      title: ["権限レベルの考え方", "Cách hiểu mức quyền"],
      sub: [
        "許可される操作は権限対象ごとに設定される",
        "Thao tác được phép được thiết lập riêng cho từng đối tượng quyền",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            { h: ["表示", "Xem (View)"], tone: "orange", body: [["既存データを閲覧する", "Xem dữ liệu đã có"]] },
            { h: ["作成", "Tạo (Create)"], tone: "orange", body: [["新しいレコードを登録する", "Đăng ký record mới"]] },
            { h: ["編集", "Sửa (Edit)"], tone: "orange", body: [["既存データを更新する", "Cập nhật dữ liệu đã có"]] },
            {
              h: ["フル", "Toàn quyền (Full)"],
              tone: "orange",
              body: [
                [
                  "削除などを含む最大レベル。対象により挙動は異なる",
                  "Mức cao nhất, gồm cả xóa. Hành vi khác nhau tùy đối tượng",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["トランザクションとは", "Transaction là gì"],
      sub: [
        "業務イベントを記録し、後続処理や会計へつなぐ",
        "Ghi nhận sự kiện nghiệp vụ, nối sang xử lý tiếp theo và kế toán",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["販売系", "Nhóm bán hàng"],
              body: [["見積、販売注文、出荷、請求書、入金", "Báo giá, đơn bán hàng, xuất hàng, hóa đơn, thu tiền"]],
            },
            {
              h: ["購買系", "Nhóm mua hàng"],
              body: [
                [
                  "購買依頼、発注書、受領、支払請求書、支払",
                  "Yêu cầu mua, đơn đặt mua, nhận hàng, hóa đơn phải trả, thanh toán",
                ],
              ],
            },
            {
              h: ["在庫系", "Nhóm tồn kho"],
              body: [["在庫移動、在庫調整、組立、棚卸", "Di chuyển kho, điều chỉnh tồn kho, lắp ráp, kiểm kê"]],
            },
            {
              h: ["会計影響", "Ảnh hưởng kế toán"],
              body: [
                [
                  "取引種別と設定に応じて総勘定元帳へ転記",
                  "Ghi sổ vào sổ cái tổng hợp tùy theo loại giao dịch và thiết lập",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["ヘッダと明細", "Header và dòng chi tiết"],
      sub: ["CSV ImportやSuiteScriptでも重要な構造", "Cấu trúc quan trọng cả khi dùng CSV Import và SuiteScript"],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["ヘッダ", "Header"],
              body: [
                [
                  "取引先、日付、通貨、部門、メモなど伝票全体の情報",
                  "Thông tin của cả chứng từ: đối tác, ngày, tiền tệ, bộ phận, ghi chú…",
                ],
              ],
            },
            {
              h: ["明細", "Dòng chi tiết"],
              body: [
                [
                  "品目、数量、単価、税、ロケーションなど行ごとの情報",
                  "Thông tin từng dòng: mặt hàng, số lượng, đơn giá, thuế, location…",
                ],
              ],
            },
            {
              h: ["サブリスト", "Sublist"],
              body: [
                [
                  "品目、経費、適用、関連レコードなど複数行を保持",
                  "Lưu nhiều dòng như mặt hàng, chi phí, áp dụng, record liên quan",
                ],
              ],
            },
            {
              h: ["注意点", "Điểm cần chú ý"],
              body: [
                [
                  "本文項目と明細項目ではID・操作方法・必須条件が異なる",
                  "Trường phần thân và trường dòng chi tiết khác nhau về ID, cách thao tác và điều kiện bắt buộc",
                ],
              ],
            },
          ],
        },
      ],
    },
    {
      title: ["画面デモ｜販売注文の構造を確認", "Demo màn hình｜Xem cấu trúc của đơn bán hàng"],
      sub: ["講師デモと受講者の確認ポイント", "Demo của giảng viên và các điểm học viên cần kiểm tra"],
      layout: "split",
      blocks: [
        {
          kind: "steps",
          label: ["操作手順", "Các bước thao tác"],
          items: [
            ["販売注文をグローバル検索で開く", "Mở đơn bán hàng bằng Global Search"],
            ["使用中のカスタムフォーム名を確認", "Kiểm tra tên custom form đang dùng"],
            ["顧客・日付・部門など本文項目を確認", "Kiểm tra các trường phần thân như khách hàng, ngày, bộ phận"],
            ["品目・数量・単価など明細項目を確認", "Kiểm tra các trường dòng chi tiết như mặt hàng, số lượng, đơn giá"],
            ["関連レコードとシステム情報を確認", "Kiểm tra record liên quan và thông tin hệ thống"],
            ["別ロールへ切り替え、表示差を確認", "Chuyển sang role khác, kiểm tra khác biệt hiển thị"],
          ],
        },
        {
          kind: "list",
          soft: true,
          label: ["確認ポイント", "Điểm kiểm tra"],
          items: [
            ["ロール名が想定どおりか", "Tên role có đúng như dự kiến không"],
            ["本文と明細を区別できるか", "Có phân biệt được phần thân và dòng chi tiết không"],
            ["フォーム名を確認できるか", "Có xác nhận được tên form không"],
            ["関連伝票をたどれるか", "Có lần theo được chứng từ liên quan không"],
            ["表示差が権限かフォームか", "Khác biệt hiển thị là do quyền hay do form"],
          ],
        },
      ],
    },
    {
      title: ["開発・設定変更前の確認", "Kiểm tra trước khi phát triển / thay đổi thiết lập"],
      sub: [
        "変更対象だけでなく、利用者と後続処理まで確認する",
        "Không chỉ đối tượng thay đổi, mà kiểm tra cả người dùng và xử lý phía sau",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          items: [
            {
              h: ["対象レコード", "Record đối tượng"],
              body: [
                [
                  "標準／カスタム、本文／明細、Internal IDを確認",
                  "Kiểm tra chuẩn / tùy biến, phần thân / dòng chi tiết, Internal ID",
                ],
              ],
            },
            {
              h: ["利用フォーム", "Form đang dùng"],
              body: [
                [
                  "フォームごとの差異と優先フォームを確認",
                  "Kiểm tra khác biệt giữa các form và form ưu tiên (preferred form)",
                ],
              ],
            },
            {
              h: ["実行ロール", "Role thực thi"],
              body: [
                [
                  "操作ユーザーとスクリプト実行時の権限を確認",
                  "Kiểm tra quyền của user thao tác và quyền khi script chạy",
                ],
              ],
            },
            {
              h: ["後続影響", "Ảnh hưởng phía sau"],
              body: [
                [
                  "保存検索、CSV、SuiteFlow、SuiteScript、外部連携を確認",
                  "Kiểm tra Saved Search, CSV, SuiteFlow, SuiteScript, liên kết bên ngoài",
                ],
              ],
            },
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
              q: ["レコードとフォームの違いは何ですか？", "Record và form khác nhau thế nào?"],
              label: ["講師用回答", "Đáp án cho giảng viên"],
              a: ["レコードはデータ、フォームは入力・表示画面", "Record là dữ liệu, form là màn hình nhập liệu / hiển thị"],
            },
            {
              q: ["ロールと権限はどのような関係ですか？", "Role và quyền có quan hệ thế nào?"],
              label: ["講師用回答", "Đáp án cho giảng viên"],
              a: ["ロールに権限を設定し、操作範囲を決める", "Gán quyền cho role để quyết định phạm vi thao tác"],
            },
            {
              q: [
                "販売注文のヘッダと明細には何が入りますか？",
                "Header và dòng chi tiết của đơn bán hàng chứa gì?",
              ],
              label: ["講師用回答", "Đáp án cho giảng viên"],
              a: [
                "ヘッダは伝票全体、明細は品目等の行情報",
                "Header là thông tin cả chứng từ, dòng chi tiết là thông tin từng dòng như mặt hàng",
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
              "NetSuiteはレコードを中心に業務データがつながる",
              "Trong NetSuite, dữ liệu nghiệp vụ liên kết với nhau xoay quanh record",
            ],
            [
              "フォームは表示・入力、ロールと権限は操作範囲を制御する",
              "Form điều khiển hiển thị / nhập liệu; role và quyền điều khiển phạm vi thao tác",
            ],
            [
              "トランザクションはヘッダと明細を持ち、後続処理へ連携する",
              "Transaction có header và dòng chi tiết, liên kết sang các xử lý tiếp theo",
            ],
            [
              "変更時は対象・フォーム・権限・後続影響を確認する",
              "Khi thay đổi, kiểm tra đối tượng · form · quyền · ảnh hưởng phía sau",
            ],
          ],
        },
        {
          kind: "note",
          dark: true,
          body: [
            "次回 Step 1：標準設定を組み合わせ、コードを書かずに要件を実現する",
            "Buổi sau Step 1: kết hợp các thiết lập chuẩn để đáp ứng yêu cầu mà không cần viết code",
          ],
        },
      ],
    },
  ],
};
