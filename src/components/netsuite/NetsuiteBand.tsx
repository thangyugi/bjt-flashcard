import type { CSSProperties } from "react";
import Link from "next/link";
import { DECKS } from "@/data/netsuite";
import { IsoIcon } from "@/components/home/drawing/IsoIcon";
import { ArrowLong } from "@/components/home/icons";

/** Cột "NetSuite" trên trang Khóa học: cùng kiểu cột khóa học, dẫn tới /netsuite */
export function NetsuiteBand() {
  const slides = DECKS.reduce((n, d) => n + d.slides.length + 1, 0);
  return (
    <div className="cols solo">
      <div className="col course" style={{ "--c": "#0f9585" } as CSSProperties}>
        <Link className="hit" href="/netsuite" aria-label="NetSuite: mở tài liệu đào tạo" />
        <div className="art">
          <IsoIcon name="netsuite" />
        </div>
        <div className="cbody">
          <div className="meta">
            <span>Đào tạo lập trình viên</span>
            <span className="mincho" lang="ja">
              開発者研修
            </span>
          </div>
          <h3 className="hx ch3">
            <span>NetSuite</span>
            <span>Developer</span>
          </h3>
          <ul className="facts">
            <li>
              <b>{DECKS.length}</b> tài liệu, <b>{slides}</b> slide
            </li>
            <li>Tiếng Nhật có furigana, kèm bản tiếng Việt</li>
          </ul>
          <div className="go foot">
            <span>Mở tài liệu</span>
            <ArrowLong />
          </div>
        </div>
      </div>
    </div>
  );
}
