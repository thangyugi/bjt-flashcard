import type { Practice } from "./types";

/**
 * Hướng dẫn thực hành Step 0 (tài liệu bổ sung, không có trong file pptx).
 * Đường dẫn menu ghi theo giao diện tiếng Anh của NetSuite.
 */
export const STEP0_PRACTICE: Practice = {
  intro: [
    "講義の各スライドに沿って、実際のNetSuite画面で確認しながら進める実習です。設定は保存せず「見る・たどる・確かめる」ことが中心です。",
    "Bài thực hành bám theo từng slide của bài giảng, vừa làm vừa kiểm tra trên màn hình NetSuite thật. Trọng tâm là “xem · lần theo · xác nhận”, không lưu thay đổi thiết lập.",
  ],
  prep: [
    [
      "本番環境ではなく、Sandboxまたは研修用アカウントを使う",
      "Dùng Sandbox hoặc tài khoản đào tạo, không dùng môi trường production",
    ],
    [
      "管理者ロールと、権限の少ないロール（営業担当など）の2つを使えるようにしておく",
      "Chuẩn bị sẵn 2 role: role quản trị (Administrator) và một role ít quyền (ví dụ nhân viên bán hàng)",
    ],
    [
      "Internal IDを画面に表示する設定をオンにする（ホーム (Home) > プリファレンスの設定 (Set Preferences) > 一般 (General) > 内部IDを表示 (Show Internal IDs)）",
      "Bật hiển thị Internal ID trên màn hình (ホーム (Home) > プリファレンスの設定 (Set Preferences) > 一般 (General) > 内部IDを表示 (Show Internal IDs))",
    ],
    [
      "結果を書き込むメモ（紙・テキストどちらでも可）を用意する",
      "Chuẩn bị chỗ ghi chép kết quả (giấy hoặc file text đều được)",
    ],
  ],
  exercises: [
    {
      title: ["実習1｜基本画面を歩いてみる", "Thực hành 1｜Dạo quanh các màn hình cơ bản"],
      slides: [3, 4],
      minutes: 10,
      goal: [
        "センター・グローバル検索・リスト画面・レコード画面の役割を、実際の操作で確認する",
        "Xác nhận bằng thao tác thực tế vai trò của Center, Global Search, màn hình danh sách và màn hình record",
      ],
      steps: [
        {
          t: [
            "ログイン後のホーム（ダッシュボード）で、表示されているポートレット・リマインダー・KPIを書き出す",
            "Trên trang Home (dashboard) sau khi đăng nhập, ghi lại các portlet, reminder, KPI đang hiển thị",
          ],
        },
        {
          t: [
            "上部メニューのタブ（Transactions、Lists、Reports など）を順に開き、会計・販売・購買・在庫がどこにあるか確認する",
            "Lần lượt mở các tab menu trên cùng (Transactions, Lists, Reports…), tìm xem kế toán · bán hàng · mua hàng · tồn kho nằm ở đâu",
          ],
          path: "トランザクション (Transactions) > 販売 (Sales) / 購買 (Purchases) / 在庫 (Inventory)",
        },
        {
          t: [
            "グローバル検索に「cus: 」に続けて顧客名の一部を入力し、顧客レコードへ直接移動する",
            "Trong Global Search, gõ “cus: ” rồi một phần tên khách hàng để nhảy thẳng tới record khách hàng",
          ],
          note: [
            "接頭辞はレコード種別名の先頭数文字。接頭辞なしで検索した場合との結果の違いも見る",
            "Tiền tố là vài chữ đầu của tên loại record. So sánh thêm với kết quả khi tìm không có tiền tố",
          ],
        },
        {
          t: [
            "顧客のリスト画面を開き、列見出しで並べ替え、フィルターで絞り込み、CSV出力ボタンの位置を確認する",
            "Mở màn hình danh sách khách hàng: sắp xếp theo tiêu đề cột, lọc bằng filter, xác nhận vị trí nút xuất CSV",
          ],
          path: "リスト (Lists) > 関係 (Relationships) > 顧客 (Customers)",
        },
        {
          t: [
            "任意の顧客を開き、本文（上部の項目）、サブリスト（下部のタブ）、System Information を確認する",
            "Mở một khách hàng bất kỳ, xem phần thân (các trường phía trên), sublist (các tab phía dưới) và System Information",
          ],
        },
      ],
      check: [
        ["ダッシュボードの構成がロールごとに異なる理由を説明できる", "Giải thích được vì sao bố cục dashboard khác nhau theo role"],
        ["グローバル検索で接頭辞を使ってレコードを開ける", "Mở được record bằng Global Search có tiền tố"],
        ["レコード画面の本文とサブリストを指し示せる", "Chỉ ra được phần thân và sublist trên màn hình record"],
      ],
    },
    {
      title: ["実習2｜レコードと識別子をたどる", "Thực hành 2｜Lần theo record và định danh"],
      slides: [5, 6],
      minutes: 10,
      goal: [
        "マスターとトランザクションの違い、Internal ID / External ID、レコード同士の関係を実データで確認する",
        "Xác nhận trên dữ liệu thật sự khác nhau giữa master và transaction, Internal ID / External ID, và quan hệ giữa các record",
      ],
      steps: [
        {
          t: [
            "顧客レコードを開き、画面上のInternal IDとブラウザのURL末尾「id=」の値が一致することを確認する",
            "Mở record khách hàng, xác nhận Internal ID trên màn hình trùng với giá trị “id=” ở cuối URL trình duyệt",
          ],
        },
        {
          t: [
            "同じ顧客のExternal ID項目を探し、値が入っているか（移行・連携で設定されたか）を確認する",
            "Tìm trường External ID của cùng khách hàng, xem có giá trị không (có được đặt khi chuyển đổi dữ liệu / liên kết không)",
          ],
        },
        {
          t: [
            "顧客のTransactionsサブタブから、出荷済みの販売注文を1件開く",
            "Từ sub-tab Transactions của khách hàng, mở một đơn bán hàng đã xuất hàng",
          ],
        },
        {
          t: [
            "販売注文のRelated Recordsサブタブで、出荷（Item Fulfillment）と請求書（Invoice）をたどる",
            "Ở sub-tab Related Records của đơn bán hàng, lần theo phiếu xuất hàng (Item Fulfillment) và hóa đơn (Invoice)",
          ],
        },
        {
          t: [
            "顧客 → 販売注文 → 出荷 → 請求書 の各Internal IDと伝票番号をメモに表で書き出す",
            "Ghi ra bảng Internal ID và số chứng từ của từng bước: khách hàng → đơn bán hàng → xuất hàng → hóa đơn",
          ],
        },
      ],
      check: [
        ["Internal IDと伝票番号（Document Number）は別物だと説明できる", "Giải thích được Internal ID và số chứng từ (Document Number) là hai thứ khác nhau"],
        ["販売プロセスの4つのレコードを前後にたどれる", "Lần theo được 4 record của quy trình bán hàng theo cả hai chiều"],
      ],
    },
    {
      title: ["実習3｜フォームの違いを見つける", "Thực hành 3｜Tìm khác biệt giữa các form"],
      slides: [7],
      minutes: 8,
      goal: [
        "同じ販売注文でもフォームによって表示項目・配置・必須が変わることを確認する",
        "Xác nhận rằng cùng một đơn bán hàng, form khác nhau sẽ khác trường hiển thị · bố trí · bắt buộc",
      ],
      steps: [
        {
          t: ["新規の販売注文画面を開く", "Mở màn hình tạo đơn bán hàng mới"],
          path: "トランザクション (Transactions) > 販売 (Sales) > 注文書を入力 (Enter Sales Orders)",
        },
        {
          t: [
            "画面上部の「Custom Form」項目で現在のフォーム名を確認し、別のフォームに切り替える",
            "Xem tên form hiện tại ở trường “Custom Form” phía trên, rồi chuyển sang form khác",
          ],
          note: [
            "切り替えると入力中の内容が消える場合がある。保存はしない",
            "Khi chuyển form, nội dung đang nhập có thể bị xóa. Không lưu",
          ],
        },
        {
          t: [
            "2つのフォームで、表示される項目・タブの並び・必須マーク（*）の違いを3つ以上書き出す",
            "Ghi ra ít nhất 3 khác biệt giữa 2 form: trường hiển thị, thứ tự tab, dấu bắt buộc (*)",
          ],
        },
        {
          t: [
            "フォーム一覧を開き、販売注文用のフォームがいくつあるか、どれが優先（Preferred）かを確認する",
            "Mở danh sách form, xem có bao nhiêu form dành cho đơn bán hàng và form nào là ưu tiên (Preferred)",
          ],
          path: "カスタマイゼーション (Customization) > フォーム (Forms) > トランザクションフォーム (Transaction Forms)",
        },
      ],
      check: [
        ["「レコード＝データ、フォーム＝画面」の違いを自分の言葉で説明できる", "Tự giải thích được “record = dữ liệu, form = màn hình”"],
        ["使用中のフォーム名をすぐに確認できる", "Xác nhận ngay được tên form đang dùng"],
      ],
    },
    {
      title: ["実習4｜ロールと権限を確認する", "Thực hành 4｜Kiểm tra role và quyền"],
      slides: [8, 9],
      minutes: 12,
      goal: [
        "ユーザー → ロール → 権限 → 制限 のつながりを、設定画面と実際の表示差で確認する",
        "Xác nhận chuỗi user → role → quyền → giới hạn qua màn hình thiết lập và khác biệt hiển thị thực tế",
      ],
      steps: [
        {
          t: [
            "従業員レコードを開き、Accessサブタブで割り当てられているロールを確認する",
            "Mở record nhân viên, xem các role được gán ở sub-tab Access",
          ],
          path: "リスト (Lists) > 従業員 (Employees) > 従業員 (Employees)",
        },
        {
          t: ["ロール一覧から、権限の少ないロールを表示する", "Từ danh sách role, mở role ít quyền"],
          path: "設定 (Setup) > ユーザー/ロール (Users/Roles) > ロールの管理 (Manage Roles)",
        },
        {
          t: [
            "Permissionsサブタブ（Transactions / Lists / Setup）で、販売注文・顧客の権限レベル（View / Create / Edit / Full）を書き出す",
            "Ở sub-tab Permissions (Transactions / Lists / Setup), ghi lại mức quyền (View / Create / Edit / Full) với đơn bán hàng và khách hàng",
          ],
        },
        {
          t: [
            "同じロールの制限（部門・子会社・従業員などの範囲）の設定を確認する",
            "Xem thiết lập giới hạn của cùng role (phạm vi bộ phận · công ty con · nhân viên…)",
          ],
        },
        {
          t: [
            "右上のロール切替（Switch Role）でそのロールに切り替え、メニュー・ダッシュボード・販売注文画面の違いを確認する",
            "Chuyển sang role đó bằng Switch Role ở góc phải trên, xem khác biệt về menu · dashboard · màn hình đơn bán hàng",
          ],
        },
      ],
      check: [
        ["権限問題を「現在のロール → 権限レベル → データ制限」の順に確認できる", "Kiểm tra được vấn đề quyền theo thứ tự “role hiện tại → mức quyền → giới hạn dữ liệu”"],
        ["View・Create・Edit・Fullの違いを例を挙げて説明できる", "Giải thích được khác biệt View · Create · Edit · Full kèm ví dụ"],
      ],
    },
    {
      title: ["実習5｜販売注文を登録してヘッダと明細を確認する", "Thực hành 5｜Tạo đơn bán hàng, xem header và dòng chi tiết"],
      slides: [10, 11],
      minutes: 12,
      goal: [
        "トランザクションを実際に作成し、ヘッダ・明細・サブリストと会計影響の有無を確認する",
        "Tự tạo một transaction, xác nhận header · dòng chi tiết · sublist và việc có ảnh hưởng kế toán hay không",
      ],
      steps: [
        {
          t: [
            "テスト用の販売注文を作成し、ヘッダに顧客・日付・部門・メモを入力する",
            "Tạo một đơn bán hàng test, nhập khách hàng · ngày · bộ phận · ghi chú ở header",
          ],
          path: "トランザクション (Transactions) > 販売 (Sales) > 注文書を入力 (Enter Sales Orders)",
        },
        {
          t: [
            "Itemsサブリストに2行追加し、品目・数量・単価を入力して保存する",
            "Thêm 2 dòng vào sublist Items, nhập mặt hàng · số lượng · đơn giá rồi lưu",
          ],
        },
        {
          t: [
            "保存後、ヘッダ項目と明細項目をそれぞれ3つずつメモに分類して書く",
            "Sau khi lưu, phân loại và ghi ra mỗi loại 3 trường: trường header và trường dòng chi tiết",
          ],
        },
        {
          t: [
            "既存の請求書を開き、Actions > GL Impact で総勘定元帳への転記内容を確認する",
            "Mở một hóa đơn có sẵn, xem bút toán ghi sổ cái qua Actions > GL Impact",
          ],
          note: [
            "販売注文には通常GL Impactがない（会計に転記されない）。請求書との違いに注目",
            "Đơn bán hàng thường không có GL Impact (không ghi sổ kế toán). Chú ý khác biệt so với hóa đơn",
          ],
        },
      ],
      check: [
        ["販売注文のヘッダと明細に何が入るか答えられる", "Trả lời được header và dòng chi tiết của đơn bán hàng chứa gì"],
        ["会計に転記される取引とされない取引の例を挙げられる", "Nêu được ví dụ giao dịch có và không ghi sổ kế toán"],
      ],
    },
    {
      title: ["実習6｜画面デモを自分で再現する", "Thực hành 6｜Tự làm lại phần demo màn hình"],
      slides: [12],
      minutes: 8,
      goal: [
        "講師デモの6手順を自分で行い、確認ポイントをすべてチェックする",
        "Tự thực hiện 6 bước demo của giảng viên và đánh dấu đủ các điểm kiểm tra",
      ],
      steps: [
        { t: ["販売注文をグローバル検索で開く", "Mở đơn bán hàng bằng Global Search"] },
        { t: ["使用中のカスタムフォーム名を確認", "Kiểm tra tên custom form đang dùng"] },
        { t: ["顧客・日付・部門など本文項目を確認", "Kiểm tra các trường phần thân như khách hàng, ngày, bộ phận"] },
        { t: ["品目・数量・単価など明細項目を確認", "Kiểm tra các trường dòng chi tiết như mặt hàng, số lượng, đơn giá"] },
        { t: ["関連レコードとシステム情報を確認", "Kiểm tra record liên quan và thông tin hệ thống"] },
        { t: ["別ロールへ切り替え、表示差を確認", "Chuyển sang role khác, kiểm tra khác biệt hiển thị"] },
      ],
      check: [
        ["ロール名が想定どおりか", "Tên role có đúng như dự kiến không"],
        ["本文と明細を区別できるか", "Có phân biệt được phần thân và dòng chi tiết không"],
        ["フォーム名を確認できるか", "Có xác nhận được tên form không"],
        ["関連伝票をたどれるか", "Có lần theo được chứng từ liên quan không"],
        ["表示差が権限かフォームか", "Khác biệt hiển thị là do quyền hay do form"],
      ],
    },
    {
      title: ["実習7｜変更前チェックシートを作る", "Thực hành 7｜Lập phiếu kiểm tra trước khi thay đổi"],
      slides: [13],
      minutes: 8,
      goal: [
        "「販売注文のメモ項目を必須にしたい」という依頼を例に、変更前に確認すべき4観点を書き出す",
        "Lấy ví dụ yêu cầu “muốn đặt trường Memo của đơn bán hàng thành bắt buộc”, ghi ra 4 góc nhìn cần kiểm tra trước khi thay đổi",
      ],
      steps: [
        {
          t: [
            "対象レコード：標準／カスタム、本文／明細、Internal IDを書く",
            "Record đối tượng: ghi chuẩn / tùy biến, phần thân / dòng chi tiết, Internal ID",
          ],
        },
        {
          t: [
            "利用フォーム：販売注文フォームの一覧から、影響するフォームと優先フォームを書く",
            "Form đang dùng: từ danh sách form đơn bán hàng, ghi các form bị ảnh hưởng và form ưu tiên",
          ],
          path: "カスタマイゼーション (Customization) > フォーム (Forms) > トランザクションフォーム (Transaction Forms)",
        },
        {
          t: [
            "実行ロール：販売注文を作成するロールを洗い出す",
            "Role thực thi: liệt kê các role tạo đơn bán hàng",
          ],
        },
        {
          t: [
            "後続影響：CSVインポートや外部連携で作成される販売注文にメモが入っているかを確認する",
            "Ảnh hưởng phía sau: kiểm tra đơn bán hàng được tạo qua CSV Import hoặc liên kết bên ngoài có điền Memo không",
          ],
          note: [
            "必須にすると、メモのないCSV・連携データが登録できなくなる可能性がある",
            "Nếu đặt bắt buộc, dữ liệu CSV · liên kết không có Memo có thể không đăng ký được",
          ],
        },
      ],
      check: [
        ["4観点（対象・フォーム・ロール・後続影響）を埋めたシートがある", "Có phiếu đã điền đủ 4 góc nhìn (đối tượng · form · role · ảnh hưởng phía sau)"],
        ["変更しない方がよいケースを1つ挙げられる", "Nêu được một trường hợp không nên thay đổi"],
      ],
    },
  ],
};
