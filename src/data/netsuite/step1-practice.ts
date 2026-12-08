import type { Practice } from "./types";

/**
 * Hướng dẫn thực hành Step 1 (tài liệu bổ sung, không có trong file pptx).
 * Đường dẫn menu ghi theo giao diện tiếng Anh của NetSuite.
 */
export const STEP1_PRACTICE: Practice = {
  intro: [
    "講義の要件例「販売注文に案件区分を追加」を、リスト → フィールド → フォーム → 登録 → 保存検索の順に、コードを書かずに一通り作る実習です。",
    "Bài thực hành dựng trọn vẹn ví dụ yêu cầu trong bài “thêm phân loại vụ việc vào đơn bán hàng” theo thứ tự list → field → form → nhập liệu → Saved Search, không viết code.",
  ],
  prep: [
    [
      "本番環境ではなく、Sandboxまたは研修用アカウントを使う",
      "Dùng Sandbox hoặc tài khoản đào tạo, không dùng môi trường production",
    ],
    [
      "カスタマイズ権限のあるロール（管理者など）でログインする",
      "Đăng nhập bằng role có quyền tùy biến (Administrator…)",
    ],
    [
      "他の受講者と重ならないよう、IDの末尾に自分のイニシャルを付ける（例：_project_type_tn）",
      "Thêm chữ cái đầu tên mình vào cuối ID để không trùng với học viên khác (ví dụ: _project_type_tn)",
    ],
  ],
  exercises: [
    {
      title: ["実習1｜実現方法を判断する", "Thực hành 1｜Quyết định cách thực hiện"],
      slides: [4, 5],
      minutes: 8,
      goal: [
        "要件ごとに「標準機能 → カスタマイズ → SuiteFlow → SuiteScript」の順で方式を選ぶ練習をする",
        "Luyện chọn phương án cho từng yêu cầu theo thứ tự “chức năng chuẩn → tùy biến → SuiteFlow → SuiteScript”",
      ],
      steps: [
        {
          t: [
            "下の5つの要件について、まず自分で方式を決めてメモに書く",
            "Với 5 yêu cầu dưới đây, tự quyết định phương án trước và ghi ra",
          ],
        },
        {
          t: [
            "理由を「保守しやすさ」の観点で一言添える",
            "Thêm một câu lý do theo góc nhìn “dễ bảo trì”",
          ],
        },
        {
          t: ["答えを開いて自分の判断と比べる", "Mở đáp án và so sánh với quyết định của mình"],
        },
      ],
      cases: [
        {
          q: [
            "販売注文の入力画面から、使わない項目を消してほしい",
            "Muốn bỏ các trường không dùng khỏi màn hình nhập đơn bán hàng",
          ],
          a: [
            "カスタマイズ（トランザクションフォームで非表示）",
            "Tùy biến (ẩn trường bằng Transaction Form)",
          ],
        },
        {
          q: [
            "販売注文で「新規・継続・更新」を選べるようにしたい",
            "Muốn chọn được “Mới · Tiếp tục · Gia hạn” trên đơn bán hàng",
          ],
          a: [
            "カスタマイズ（カスタムリスト＋トランザクション本文フィールド）",
            "Tùy biến (custom list + transaction body field)",
          ],
        },
        {
          q: [
            "案件区分ごとの受注金額を毎週ダッシュボードで見たい",
            "Muốn xem số tiền đơn hàng theo từng phân loại vụ việc trên dashboard mỗi tuần",
          ],
          a: ["保存検索（集計＋ダッシュボード表示）", "Saved Search (tổng hợp + hiển thị trên dashboard)"],
        },
        {
          q: [
            "一定金額以上の販売注文は上長の承認を必要にしたい",
            "Muốn đơn bán hàng từ một mức tiền trở lên phải được cấp trên phê duyệt",
          ],
          a: ["SuiteFlow（承認ワークフロー）", "SuiteFlow (workflow phê duyệt)"],
        },
        {
          q: [
            "販売注文の保存時に、複数の関連レコードを条件によって自動作成したい",
            "Muốn khi lưu đơn bán hàng thì tự động tạo nhiều record liên quan theo điều kiện",
          ],
          a: [
            "SuiteScript（User Event Scriptなど。標準設定では不足する複雑な処理）",
            "SuiteScript (User Event Script…; xử lý phức tạp mà thiết lập chuẩn không đủ)",
          ],
        },
      ],
      check: [
        ["5問中4問以上、正しい方式を選べた", "Chọn đúng phương án ít nhất 4/5 câu"],
        ["SuiteScriptを最後に検討する理由を説明できる", "Giải thích được vì sao SuiteScript được cân nhắc sau cùng"],
      ],
    },
    {
      title: ["実習2｜カスタムリストを作成する", "Thực hành 2｜Tạo custom list"],
      slides: [9, 14],
      minutes: 6,
      goal: [
        "案件区分の選択肢「新規・継続・更新」を一元管理するカスタムリストを作る",
        "Tạo custom list quản lý tập trung các lựa chọn phân loại vụ việc “Mới · Tiếp tục · Gia hạn”",
      ],
      steps: [
        {
          t: ["カスタムリストの新規作成画面を開く", "Mở màn hình tạo custom list mới"],
          path: "カスタマイゼーション (Customization) > リスト、レコード、およびフィールド (Lists, Records, & Fields) > リスト (Lists) > 新規 (New)",
        },
        {
          t: [
            "Nameに「案件区分」、IDに「_project_type」を入力する",
            "Nhập “案件区分” vào Name và “_project_type” vào ID",
          ],
          note: [
            "保存すると自動で「customlist」が先頭に付き、customlist_project_type になる",
            "Khi lưu, tiền tố “customlist” được tự thêm vào đầu, thành customlist_project_type",
          ],
        },
        {
          t: [
            "Valuesサブタブに「新規」「継続」「更新」の3行を追加して保存する",
            "Thêm 3 dòng “新規”, “継続”, “更新” vào sub-tab Values rồi lưu",
          ],
        },
        {
          t: [
            "保存後のスクリプトIDと、各値のInternal IDを確認する",
            "Sau khi lưu, xem Script ID và Internal ID của từng giá trị",
          ],
        },
      ],
      check: [
        ["customlist_ で始まるIDのリストが作成されている", "Đã có list với ID bắt đầu bằng customlist_"],
        ["3つの値が正しい順序で登録されている", "3 giá trị đã được đăng ký đúng thứ tự"],
      ],
    },
    {
      title: ["実習3｜トランザクション本文フィールドを作成する", "Thực hành 3｜Tạo transaction body field"],
      slides: [7, 8, 14],
      minutes: 10,
      goal: [
        "販売注文の本文に「案件区分」項目を追加し、型・適用先・保存値・表示を設計どおりに設定する",
        "Thêm trường “phân loại vụ việc” vào phần thân đơn bán hàng, thiết lập kiểu · nơi áp dụng · giá trị lưu · hiển thị đúng thiết kế",
      ],
      steps: [
        {
          t: ["トランザクション本文フィールドの新規作成画面を開く", "Mở màn hình tạo transaction body field mới"],
          path: "カスタマイゼーション (Customization) > リスト、レコード、およびフィールド (Lists, Records, & Fields) > トランザクションボディフィールド (Transaction Body Fields) > 新規 (New)",
        },
        {
          t: [
            "Labelに「案件区分」、IDに「_project_type」を入力する（保存後 custbody_project_type）",
            "Nhập “案件区分” vào Label và “_project_type” vào ID (sau khi lưu thành custbody_project_type)",
          ],
          note: [
            "スクリプトIDは後から変更しにくい。チームの命名規則に合わせる",
            "Script ID khó đổi về sau. Đặt theo quy tắc đặt tên của nhóm",
          ],
        },
        {
          t: [
            "Typeに「List/Record」、List/Recordに実習2で作った「案件区分」を選ぶ",
            "Chọn Type là “List/Record”, List/Record là “案件区分” đã tạo ở Thực hành 2",
          ],
        },
        {
          t: [
            "Store Valueにチェックが入っていることを確認する",
            "Xác nhận Store Value đang được đánh dấu",
          ],
          note: [
            "保存値にしないと、値が保存されず検索・集計に使えない",
            "Nếu không lưu giá trị, giá trị sẽ không được lưu và không dùng được cho tìm kiếm · tổng hợp",
          ],
        },
        {
          t: [
            "Applies ToサブタブでSaleにチェックを入れ、販売系トランザクションに限定する",
            "Ở sub-tab Applies To, đánh dấu Sale để giới hạn cho các giao dịch bán hàng",
          ],
        },
        {
          t: [
            "DisplayサブタブでSubtabを「Main」にして保存する",
            "Ở sub-tab Display, đặt Subtab là “Main” rồi lưu",
          ],
        },
      ],
      check: [
        ["custbody_ で始まるフィールドが作成されている", "Đã có field với ID bắt đầu bằng custbody_"],
        ["型がList/Recordで、案件区分リストを参照している", "Kiểu là List/Record và tham chiếu list 案件区分"],
        ["適用先が販売系に限定されている", "Nơi áp dụng đã được giới hạn ở nhóm bán hàng"],
      ],
    },
    {
      title: ["実習4｜フォームへ項目を配置する", "Thực hành 4｜Đặt trường vào form"],
      slides: [6, 14],
      minutes: 8,
      goal: [
        "販売注文フォームで案件区分を業務順の位置に表示し、必須にするかを判断する",
        "Hiển thị phân loại vụ việc ở vị trí theo trình tự nghiệp vụ trên form đơn bán hàng, và quyết định có đặt bắt buộc hay không",
      ],
      steps: [
        {
          t: [
            "販売注文用のフォームを選び「Customize」で編集用のコピーを作る",
            "Chọn form dành cho đơn bán hàng, bấm “Customize” để tạo bản sao chỉnh sửa",
          ],
          path: "カスタマイゼーション (Customization) > フォーム (Forms) > トランザクションフォーム (Transaction Forms)",
          note: [
            "標準フォームは直接変更できない。コピーに分かりやすい名前を付ける",
            "Không sửa trực tiếp form chuẩn được. Đặt tên dễ hiểu cho bản sao",
          ],
        },
        {
          t: [
            "Screen Fields > Main で「案件区分」を探し、Showにチェックを入れる",
            "Ở Screen Fields > Main, tìm “案件区分” và đánh dấu Show",
          ],
        },
        {
          t: [
            "顧客や日付の近くへドラッグして、業務順に並べる",
            "Kéo trường lên gần khách hàng và ngày để sắp theo trình tự nghiệp vụ",
          ],
        },
        {
          t: [
            "Mandatoryにするか判断する。例外業務（例：見積から変換する注文）がないか考えてから決める",
            "Quyết định có đánh dấu Mandatory không. Cân nhắc các nghiệp vụ ngoại lệ (vd. đơn chuyển từ báo giá) rồi mới quyết",
          ],
        },
        {
          t: ["保存する", "Lưu lại"],
        },
      ],
      check: [
        ["新しいフォームに案件区分が表示されている", "Form mới đã hiển thị phân loại vụ việc"],
        ["必須にした／しなかった理由を説明できる", "Giải thích được lý do đặt / không đặt bắt buộc"],
      ],
    },
    {
      title: ["実習5｜テスト用販売注文で値を登録する", "Thực hành 5｜Nhập giá trị trên đơn bán hàng test"],
      slides: [14],
      minutes: 6,
      goal: [
        "作成したフォームで販売注文を登録し、値が保存・表示されることを確認する",
        "Tạo đơn bán hàng bằng form vừa làm, xác nhận giá trị được lưu và hiển thị",
      ],
      steps: [
        {
          t: [
            "販売注文を新規作成し、Custom Formで実習4のフォームを選ぶ",
            "Tạo đơn bán hàng mới, chọn form của Thực hành 4 ở Custom Form",
          ],
          path: "トランザクション (Transactions) > 販売 (Sales) > 注文書を入力 (Enter Sales Orders)",
        },
        {
          t: [
            "案件区分を変えて3件（新規・継続・更新）登録する。各注文に明細を2行以上入れる",
            "Tạo 3 đơn với 3 phân loại khác nhau (Mới · Tiếp tục · Gia hạn). Mỗi đơn có từ 2 dòng chi tiết trở lên",
          ],
          note: [
            "明細を複数行にしておくと、実習6でメインライン条件の違いが分かりやすい",
            "Để nhiều dòng chi tiết sẽ dễ thấy khác biệt của điều kiện Main Line ở Thực hành 6",
          ],
        },
        {
          t: [
            "権限の少ないロールに切り替え、案件区分が見えるか・入力できるかを確認する",
            "Chuyển sang role ít quyền, kiểm tra có thấy và nhập được phân loại vụ việc không",
          ],
        },
      ],
      check: [
        ["3件の販売注文に案件区分が保存されている", "3 đơn bán hàng đã lưu phân loại vụ việc"],
        ["利用ロールでも表示・入力できる", "Role sử dụng cũng xem và nhập được"],
      ],
    },
    {
      title: ["実習6｜保存検索で抽出・集計する", "Thực hành 6｜Lọc và tổng hợp bằng Saved Search"],
      slides: [12, 14, 15],
      minutes: 12,
      goal: [
        "案件区分を結果列と条件に使い、1伝票1行の一覧と区分別の集計を作る",
        "Dùng phân loại vụ việc làm cột kết quả và điều kiện, tạo danh sách mỗi chứng từ 1 dòng và bảng tổng hợp theo phân loại",
      ],
      steps: [
        {
          t: ["トランザクションの保存検索を新規作成する", "Tạo Saved Search mới loại Transaction"],
          path: "レポート (Reports) > 保存検索 (Saved Searches) > すべての保存検索 (All Saved Searches) > 新規 (New) > トランザクション (Transaction)",
        },
        {
          t: [
            "Criteriaに「Type = Sales Order」と「Main Line = True」を設定する",
            "Ở Criteria, đặt “Type = Sales Order” và “Main Line = True”",
          ],
        },
        {
          t: [
            "Resultsに日付・伝票番号・顧客・金額・案件区分の列を追加する",
            "Ở Results, thêm các cột ngày · số chứng từ · khách hàng · số tiền · phân loại vụ việc",
          ],
        },
        {
          t: [
            "Available Filtersに案件区分を追加し、保存して実行する。フィルターで「継続」だけを抽出する",
            "Thêm phân loại vụ việc vào Available Filters, lưu và chạy. Dùng filter để chỉ lọc “継続”",
          ],
        },
        {
          t: [
            "Main Line条件を外して再実行し、明細行の数だけ重複することを確認してから元に戻す",
            "Bỏ điều kiện Main Line rồi chạy lại, xác nhận các dòng bị lặp theo số dòng chi tiết, sau đó trả lại như cũ",
          ],
        },
        {
          t: [
            "ResultsのSummary Typeで、案件区分をGroup、伝票番号をCount、金額をSumにして区分別に集計する",
            "Ở Summary Type của Results, đặt phân loại vụ việc = Group, số chứng từ = Count, số tiền = Sum để tổng hợp theo phân loại",
          ],
        },
      ],
      check: [
        ["1伝票1行で一覧が表示される", "Danh sách hiển thị mỗi chứng từ 1 dòng"],
        ["案件区分で絞り込める", "Lọc được theo phân loại vụ việc"],
        ["区分別の件数と金額が集計できる", "Tổng hợp được số đơn và số tiền theo phân loại"],
      ],
    },
    {
      title: ["実習7（発展）｜カスタムレコードと比べる", "Thực hành 7 (nâng cao)｜So sánh với custom record"],
      slides: [10, 11],
      minutes: 10,
      goal: [
        "区分ごとに責任者・有効期間・コードを持たせる場合を想定し、リストとレコードの違いを体験する",
        "Giả định mỗi phân loại cần có người phụ trách · thời hạn hiệu lực · mã riêng, để trải nghiệm khác biệt giữa list và record",
      ],
      steps: [
        {
          t: ["カスタムレコードの新規作成画面を開く", "Mở màn hình tạo custom record mới"],
          path: "カスタマイゼーション (Customization) > リスト、レコード、およびフィールド (Lists, Records, & Fields) > レコードタイプ (Record Types) > 新規 (New)",
        },
        {
          t: [
            "Nameに「案件区分マスター」、IDに「_project_type_master」を入力して保存する（customrecord_project_type_master）",
            "Nhập “案件区分マスター” vào Name, “_project_type_master” vào ID rồi lưu (thành customrecord_project_type_master)",
          ],
        },
        {
          t: [
            "フィールドを3つ追加する：責任者（List/Record：Employee）、有効期間（Date）、コード（Free-Form Text）",
            "Thêm 3 field: người phụ trách (List/Record: Employee), thời hạn hiệu lực (Date), mã (Free-Form Text)",
          ],
        },
        {
          t: [
            "「新規・継続・更新」の3件を登録し、実習2のリストと比べて何ができるようになったかを書く",
            "Đăng ký 3 bản ghi “Mới · Tiếp tục · Gia hạn”, so sánh với list ở Thực hành 2 và ghi ra những gì làm thêm được",
          ],
        },
        {
          t: [
            "Permissionsなどアクセス設定のサブタブを確認する",
            "Xem các sub-tab thiết lập truy cập như Permissions",
          ],
        },
      ],
      check: [
        ["複数属性を持つならレコード、単純な選択肢ならリスト、と説明できる", "Giải thích được: nhiều thuộc tính thì dùng record, lựa chọn đơn giản thì dùng list"],
        ["研修用に作ったリスト・フィールド・レコードを片付けるか、名前で研修用と分かるようにしておく", "Dọn các list · field · record tạo để học, hoặc đặt tên để nhận ra là dùng cho đào tạo"],
      ],
    },
  ],
};
