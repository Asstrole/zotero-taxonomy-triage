#!/usr/bin/env python3
"""Generate test/fixtures/two-column.pdf using pure Python (zero third-party deps)."""
import os

PAGE_1_TITLE = ("Neighborhood Commons: Qualitative Field Study", 54, 740, 14)

PAGE_1_LEFT = [
    "Community gardens provide shared green space",
    "for residents who lack private yards, and they",
    "often anchor the social trans-",
    "formation of vacant urban lots into places",
    "of routine neighborly contact.",
    "Survey responses from 212 gardeners indicate",
    "that weekly participation was associated with",
    "higher reported trust in nearby neighbors.",
]

PAGE_1_RIGHT = [
    "This study asks how gardeners describe the",
    "meaning of shared plots over a full growing",
    "season, using semi-structured interviews with",
    "participants at four municipal sites.",
    "Future work should examine whether these",
    "patterns hold in rural settings, where land",
    "tenure and travel distance differ greatly.",
]

PAGE_2_LEFT = [
    "Theoretical framing draws on the concept of",
    "third places, informal settings outside home",
    "and work where people gather by choice.",
    "It remains unclear whether short leases",
    "discourage long-term investment in soil.",
]

PAGE_2_RIGHT = [
    "Gardeners repeatedly named water access as",
    "the most pressing practical constraint they",
    "faced during the hottest summer months.",
    "Several participants questioned whether the",
    "city should charge plot fees at all.",
]


def pdf_esc(s: str) -> str:
    return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def draw_text(x: float, y: float, size: int, text: str) -> str:
    return f"BT /F1 {size} Tf 1 0 0 1 {x} {y} Tm ({pdf_esc(text)}) Tj ET"


def build_pdf() -> bytes:
    # Page 1: title, then left column top-to-bottom, then right column top-to-bottom
    p1_cmds = [draw_text(PAGE_1_TITLE[1], PAGE_1_TITLE[2], PAGE_1_TITLE[3], PAGE_1_TITLE[0])]
    for i, line in enumerate(PAGE_1_LEFT):
        p1_cmds.append(draw_text(54, 700 - i * 13, 10, line))
    for i, line in enumerate(PAGE_1_RIGHT):
        p1_cmds.append(draw_text(318, 700 - i * 13, 10, line))
    p1_stream = ("\n".join(p1_cmds) + "\n").encode("latin-1")

    # Page 2: interleaved (left i, right i)
    p2_cmds = []
    for i in range(max(len(PAGE_2_LEFT), len(PAGE_2_RIGHT))):
        y = 700 - i * 13
        if i < len(PAGE_2_LEFT):
            p2_cmds.append(draw_text(54, y, 10, PAGE_2_LEFT[i]))
        if i < len(PAGE_2_RIGHT):
            p2_cmds.append(draw_text(318, y, 10, PAGE_2_RIGHT[i]))
    p2_stream = ("\n".join(p2_cmds) + "\n").encode("latin-1")

    objects = [
        b"<< /Type /Catalog /Pages 2 0 R /PageLabels << /Nums [0 << /S /D /St 101 >>] >> >>",
        b"<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        f"<< /Length {len(p1_stream)} >>\nstream\n".encode("ascii") + p1_stream + b"endstream",
        f"<< /Length {len(p2_stream)} >>\nstream\n".encode("ascii") + p2_stream + b"endstream",
    ]

    buf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for idx, obj in enumerate(objects, 1):
        offsets.append(len(buf))
        buf.extend(f"{idx} 0 obj\n".encode("ascii"))
        buf.extend(obj)
        buf.extend(b"\nendobj\n")

    xref_pos = len(buf)
    buf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    buf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        buf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    buf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(buf)


def main():
    out_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "two-column.pdf")
    data = build_pdf()
    with open(out_path, "wb") as f:
        f.write(data)
    print(f"Wrote {out_path} ({len(data)} bytes)")


if __name__ == "__main__":
    main()
