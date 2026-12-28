import type { CSSProperties } from "react";
import Link from "next/link";
import { IsoIcon } from "@/components/home/drawing/IsoIcon";
import { ArrowLong } from "@/components/home/icons";
import { NS_COLOR, NS_PATH } from "@/lib/ns/meta";

/** Danh sách công cụ: cùng kiểu cột với trang Khóa học. Thêm công cụ mới = thêm một cột. */
export function ToolBand() {
  return (
    <div className="cols solo">
      <div className="col course" style={{ "--c": NS_COLOR } as CSSProperties}>
        <Link className="hit" href={NS_PATH} aria-label="Mở NetSuite Supporter" />
        <div className="art">
          <IsoIcon name="netsuite" />
        </div>
        <div className="cbody">
          <div className="meta">
            <span>Extension cho Chrome / Edge</span>
            <span className="mincho" lang="ja">
              開発支援
            </span>
          </div>
          <h3 className="hx ch3">
            <span>NetSuite</span>
            <span>Supporter</span>
          </h3>
          <ul className="facts">
            <li>Tra field ID, script, context; sinh khung SuiteScript 2.1</li>
            <li>Theo dõi đơn hàng đến bước nào, gom danh sách nhiều trang</li>
          </ul>
          <div className="go foot">
            <span>Mở công cụ</span>
            <ArrowLong />
          </div>
        </div>
      </div>
    </div>
  );
}
