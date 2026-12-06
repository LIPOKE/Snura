import { NextResponse } from "next/server";

/** Presmerovanie na cestu v rámci aplikácie (nezávisle od hostu). Lokálne používajte localhost, nie 127.0.0.1 – Next ho prepisuje a cookies by sa stratili. */
export function relativeRedirect(path: string, status = 307) {
  return new NextResponse(null, { status, headers: { Location: path } });
}
