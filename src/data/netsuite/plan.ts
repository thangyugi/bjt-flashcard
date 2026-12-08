import type { Deck } from "./types";

/** NetSuite_開発者育成プラン_1.pptx */
export const PLAN: Deck = {
  slug: "plan",
  tab: ["育成プラン", "Kế hoạch đào tạo"],
  file: "NetSuite_開発者育成プラン_1.pptx",
  image: "/netsuite/plan.webp",
  cover: {
    title: ["NetSuite 開発者\n育成プラン", "Kế hoạch đào tạo\nlập trình viên NetSuite"],
    sub: [
      "基本構造の理解から、セルフカスタマイズ、SuiteScript実践まで",
      "Từ hiểu cấu trúc cơ bản, tự tùy biến (self-customize) đến thực hành SuiteScript",
    ],
    badge: ["4ステップ育成", "Đào tạo qua 4 bước"],
    foot: [
      "小規模開発をレビュー付きで担当できる状態を目指す",
      "Mục tiêu: có thể đảm nhận các phát triển quy mô nhỏ (có review)",
    ],
    credit: [
      "Visual on this slide was generated with Microsoft Copilot.",
      "Hình ảnh trên slide này được tạo bằng Microsoft Copilot.",
    ],
  },
  slides: [
    {
      title: ["育成の狙い", "Mục đích đào tạo"],
      sub: [
        "「コードを書ける」だけでなく、NetSuiteらしい実装判断ができる開発者を育成",
        "Không chỉ “viết được code”, mà đào tạo lập trình viên biết đưa ra quyết định triển khai đúng kiểu NetSuite",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 3,
          items: [
            {
              h: ["標準機能を理解", "Hiểu chức năng chuẩn"],
              tone: "navy",
              body: [
                [
                  "レコード・フォーム・権限・トランザクションの基本を押さえる",
                  "Nắm vững cơ bản về record, form, quyền và giao dịch (transaction)",
                ],
                ["機能の前提や影響範囲を判断できる", "Đánh giá được tiền đề và phạm vi ảnh hưởng của chức năng"],
              ],
            },
            {
              h: ["まず設定で実現", "Trước hết, thực hiện bằng thiết lập"],
              tone: "teal",
              body: [
                [
                  "SuiteScriptを使う前に、セルフカスタマイズで実現可能か検討する",
                  "Trước khi dùng SuiteScript, xem xét liệu có thể thực hiện bằng tự tùy biến hay không",
                ],
                ["保守しやすい方式を優先する", "Ưu tiên phương án dễ bảo trì"],
              ],
            },
            {
              h: ["開発まで", "Đến phát triển"],
              tone: "orange",
              body: [
                ["既存コードの理解、実装、デプロイ", "Hiểu code hiện có, triển khai (implement), deploy"],
                ["小規模開発への参加準備を整える", "Sẵn sàng tham gia các phát triển quy mô nhỏ"],
              ],
            },
          ],
        },
        {
          kind: "note",
          body: [
            "到達目標：小規模なNetSuiteカスタマイズ・開発を、レビュー付きで対応できる状態",
            "Mục tiêu cần đạt: xử lý được các tùy biến / phát triển NetSuite quy mô nhỏ (có review)",
          ],
        },
      ],
    },
    {
      title: ["育成ロードマップ", "Lộ trình đào tạo"],
      sub: [
        "基礎理解から実践演習まで、段階的にスキルを積み上げる",
        "Tích lũy kỹ năng từng bước, từ hiểu nền tảng đến bài tập thực hành",
      ],
      blocks: [
        {
          kind: "flow",
          end: "4",
          items: [
            {
              n: "0",
              tone: "navy",
              h: ["基本操作・標準機能", "Thao tác cơ bản · Chức năng chuẩn"],
              body: [
                "レコード／フォーム／ロール／権限／トランザクション",
                "Record / Form / Role / Quyền / Transaction",
              ],
            },
            {
              n: "1",
              tone: "teal",
              h: ["セルフカスタマイズ", "Tự tùy biến (Self-customize)"],
              body: [
                "フォーム／リスト／レコード／フィールド／保存検索",
                "Form / List / Record / Field / Saved Search",
              ],
            },
            {
              n: "2",
              tone: "blue",
              h: ["SuiteScript基礎", "SuiteScript cơ bản"],
              body: ["JavaScript／SuiteScript 2.1／主要モジュール", "JavaScript / SuiteScript 2.1 / Các module chính"],
            },
            {
              n: "3",
              tone: "orange",
              h: ["SuiteScript実践", "SuiteScript thực hành"],
              body: ["User Event／Client Script／デプロイ／ログ", "User Event / Client Script / Deploy / Log"],
            },
          ],
        },
        {
          kind: "note",
          body: [
            "最終到達点：標準機能とSuiteScriptを使い分け、小規模開発をレビュー付きで対応",
            "Đích cuối cùng: biết dùng đúng lúc chức năng chuẩn và SuiteScript, xử lý phát triển quy mô nhỏ (có review)",
          ],
        },
      ],
    },
    {
      title: ["Step 0｜NetSuite基本操作・標準機能", "Step 0｜Thao tác cơ bản · Chức năng chuẩn của NetSuite"],
      sub: [
        "開発の前提となるNetSuiteの基本構造を理解する",
        "Hiểu cấu trúc cơ bản của NetSuite — tiền đề cho việc phát triển",
      ],
      layout: "split",
      blocks: [
        {
          kind: "terms",
          label: ["学習テーマ", "Chủ đề học"],
          items: [
            { h: ["レコード", "Record"], body: ["データを保持する基本単位", "Đơn vị cơ bản lưu giữ dữ liệu"] },
            { h: ["フォーム", "Form"], body: ["入力・表示画面の構成", "Cấu trúc màn hình nhập liệu / hiển thị"] },
            { h: ["ロール", "Role (vai trò)"], body: ["利用者の業務上の役割", "Vai trò nghiệp vụ của người dùng"] },
            {
              h: ["権限", "Quyền (Permission)"],
              body: ["参照・作成・編集・削除の制御", "Kiểm soát xem · tạo · sửa · xóa"],
            },
            {
              h: ["トランザクション", "Transaction (giao dịch)"],
              body: ["ヘッダと明細を持つ業務データ", "Dữ liệu nghiệp vụ có header và dòng chi tiết"],
            },
          ],
        },
        {
          kind: "goal",
          label: ["到達目標", "Mục tiêu cần đạt"],
          body: [
            "NetSuiteがどのようなレコード構造、画面、権限、トランザクションで動いているかを説明できる。",
            "Giải thích được NetSuite vận hành với cấu trúc record, màn hình, quyền và transaction như thế nào.",
          ],
          sub: [
            "開発対象・影響範囲・必要権限を判断するための土台をつくる",
            "Xây nền tảng để đánh giá đối tượng phát triển, phạm vi ảnh hưởng và quyền cần thiết",
          ],
        },
      ],
    },
    {
      title: ["Step 1｜セルフカスタマイズ", "Step 1｜Tự tùy biến (Self-customize)"],
      sub: [
        "SuiteScriptを使わず、NetSuite標準の設定機能で実現できる範囲を習得",
        "Không dùng SuiteScript — nắm phạm vi có thể thực hiện bằng chức năng thiết lập chuẩn của NetSuite",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 2,
          inline: true,
          items: [
            {
              h: ["トランザクションフォーム", "Transaction Form"],
              tone: "teal",
              body: [["項目配置、表示、必須、フォームの使い分け", "Bố trí trường, hiển thị, bắt buộc, dùng nhiều form"]],
            },
            {
              h: ["カスタムフィールド", "Custom Field"],
              tone: "teal",
              body: [
                [
                  "標準・カスタムレコードへ管理項目を追加",
                  "Thêm trường quản lý vào record chuẩn / record tùy biến",
                ],
              ],
            },
            {
              h: ["カスタムリスト", "Custom List"],
              tone: "teal",
              body: [["選択肢を共通化し、入力値を統一", "Dùng chung danh sách lựa chọn, thống nhất giá trị nhập"]],
            },
            {
              h: ["保存検索", "Saved Search"],
              tone: "orange",
              body: [["条件抽出、一覧、集計、監視に活用", "Dùng để lọc theo điều kiện, liệt kê, tổng hợp, giám sát"]],
            },
            {
              h: ["カスタムレコード", "Custom Record"],
              tone: "teal",
              body: [["業務固有の管理データを保持", "Lưu dữ liệu quản lý đặc thù của nghiệp vụ"]],
            },
          ],
        },
        {
          kind: "note",
          body: [
            "標準機能を優先することで、保守性・変更容易性・バージョンアップ追随性を確保する",
            "Ưu tiên chức năng chuẩn để đảm bảo tính dễ bảo trì, dễ thay đổi và theo kịp các bản nâng cấp",
          ],
        },
      ],
    },
    {
      title: ["Step 2｜SuiteScript基礎", "Step 2｜SuiteScript cơ bản"],
      sub: [
        "JavaScriptとSuiteScript 2.1の基本構造を理解し、レコード操作を実装",
        "Hiểu cấu trúc cơ bản của JavaScript và SuiteScript 2.1, triển khai thao tác với record",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 3,
          items: [
            {
              h: ["JavaScript基礎", "JavaScript cơ bản"],
              tone: "blue",
              body: [["変数、配列、オブジェクト、関数", "Biến, mảng, object, hàm"]],
            },
            {
              h: ["SuiteScript 2.1", "SuiteScript 2.1"],
              tone: "blue",
              body: [["define構文、モジュール、エントリポイント", "Cú pháp define, module, entry point"]],
            },
            {
              h: ["N/record", "N/record"],
              tone: "teal",
              body: [["レコードの作成・取得・更新", "Tạo · lấy · cập nhật record"]],
            },
            {
              h: ["N/search", "N/search"],
              tone: "teal",
              body: [["保存検索・検索結果の取得", "Saved Search · lấy kết quả tìm kiếm"]],
            },
            {
              h: ["N/log", "N/log"],
              tone: "teal",
              body: [["デバッグ・処理状況・エラーの記録", "Ghi log debug · tình trạng xử lý · lỗi"]],
            },
            {
              h: ["演習", "Bài tập"],
              tone: "orange",
              body: [
                [
                  "検索 → レコード取得 → 項目更新 → ログ出力",
                  "Tìm kiếm → lấy record → cập nhật trường → xuất log",
                ],
              ],
            },
          ],
        },
        {
          kind: "note",
          body: [
            "到達目標：既存コードを読み解き、レコード取得・検索・更新の基本処理を実装できる",
            "Mục tiêu cần đạt: đọc hiểu code hiện có, triển khai được các xử lý cơ bản lấy · tìm kiếm · cập nhật record",
          ],
        },
      ],
    },
    {
      title: ["Step 3｜SuiteScript実践", "Step 3｜SuiteScript thực hành"],
      sub: [
        "要件に応じたスクリプト種別の選択と、デプロイ・エラー調査まで習得",
        "Nắm cách chọn loại script theo yêu cầu, đến cả deploy và điều tra lỗi",
      ],
      blocks: [
        {
          kind: "cards",
          cols: 3,
          items: [
            {
              h: ["User Event Script", "User Event Script"],
              tone: "blue",
              body: [
                ["レコード保存の前後で実行", "Chạy trước / sau khi lưu record"],
                [
                  "入力チェック、初期値設定、関連レコード更新など",
                  "Kiểm tra dữ liệu nhập, đặt giá trị mặc định, cập nhật record liên quan…",
                ],
              ],
            },
            {
              h: ["Client Script", "Client Script"],
              tone: "teal",
              body: [
                ["画面操作時にブラウザ側で実行", "Chạy phía trình duyệt khi thao tác trên màn hình"],
                [
                  "入力補助、項目変更時の制御、警告表示など",
                  "Hỗ trợ nhập liệu, điều khiển khi trường thay đổi, hiện cảnh báo…",
                ],
              ],
            },
            {
              h: ["Suitlet", "Suitelet"],
              tone: "orange",
              body: [
                ["画面の作成", "Tạo màn hình"],
                ["検索結果の表示\nClient Scriptとの組み合わせ", "Hiển thị kết quả tìm kiếm\nKết hợp với Client Script"],
              ],
            },
          ],
        },
        {
          kind: "note",
          body: [
            "判断基準：実行タイミング、ユーザー操作の有無、権限、再実行時の安全性",
            "Tiêu chí lựa chọn: thời điểm chạy, có thao tác người dùng hay không, quyền, an toàn khi chạy lại",
          ],
        },
      ],
    },
  ],
};
