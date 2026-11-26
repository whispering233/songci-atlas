# textbase · 词作文本中间层

这里是 T4 的产物：按词人分文件的**未经编年系地**的文本层。
它不进站点，只有被 T5 组装进 `data/compiled/works.json` 后才发布。

字段：`rhythmic`（词牌）/ `mode`（宫调，可空）/ `preface`（小序，可空）/ `text`（正文，片界以全角空格分隔）/ `source`（底本与卷次）。

现有 22 部宋人别集、共 3661 首；`normalize-map.json` 是检索用异体字归一表，词句本身不改写。
