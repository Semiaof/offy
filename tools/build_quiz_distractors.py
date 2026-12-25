"""Generate high-difficulty, multi-axis tagged quiz distractors for all 8,050 HSK 3.0 words
in data/hsk.js (+ visual char lookalike table OFFY_DATA.sim), then split via tools/split_hsk.py.

Sources used (all already inside this repo):
  - data/hsk.js           : 8,050 words, pinyin, POS, Thai/English glosses, 420 micro-topics
  - data/vocab/hsk1..7.js : 3,088 chars with ids, rad, strokes, pho (声旁), sem (形旁), struct
  - data/compose.js       : 3,378 IDS decompositions
  - data/synonyms.js      : 45 curated VOL. 12 confusable word groups
  - data/poly.js          : 多音字 polyphonic character readings
  - js/gbook.js           : curated grammar CONFUSE table

Output written to data/hsk.js:
  - Each word w["q"] = up to 12 compact tagged distractors ["c关心", "v放心", "s紧张", "p单心", ...]
      c = curated confusable (VOL.12 / gbook CONFUSE / AB↔BA reversal)
      v = visual / shared-morpheme / 形近字 (IDS / pho / sem / strokes)
      s = semantic / micro-topic / antonym / same-POS-same-len
      p = phonological / tone minimal pair / near-homophone / 多音字
  - Top-level OFFY_DATA["sim"] = { ch: "lookalike1lookalike2..." } (up to 8 形近字 per HSK char)
"""
import json
import math
import os
import re
import subprocess
import sys
import time
import unicodedata
from collections import Counter, defaultdict

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(APP, "data")
MARK = "window.OFFY_DATA="

# -------------------- Pinyin phonology --------------------
TONE_MAP = {}
for base, chars in [
    ("a", "āáǎà"), ("e", "ēéěè"), ("i", "īíǐì"),
    ("o", "ōóǒò"), ("u", "ūúǔù"), ("v", "ǖǘǚǜ"),
]:
    for idx, ch in enumerate(chars, 1):
        TONE_MAP[ch] = (base, idx)
TONE_MAP.update({"ń": ("n", 2), "ň": ("n", 3), "ǹ": ("n", 4), "ḿ": ("m", 2)})

PY_SYL_RE = re.compile(
    r"^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?"
    r"(iang|iong|uang|ueng|uai|uan|van|ian|iao|ang|eng|ing|ong|"
    r"ai|ei|ao|ou|an|en|in|un|vn|ia|ie|iu|ua|uo|ui|ve|ue|er|a|o|e|i|u|v)r?$"
)

# High-confusion Mandarin initial / final pairs (cost 0.25 instead of 1.0)
INIT_CONFUSE_GROUPS = [
    {"z", "zh"}, {"c", "ch"}, {"s", "sh"},
    {"zh", "ch", "sh", "r"}, {"z", "c", "s"},
    {"j", "q", "x"}, {"n", "l"}, {"r", "l"},
    {"b", "p"}, {"d", "t"}, {"g", "k"}, {"f", "h"},
    {"", "y", "w"},
]
FINAL_CONFUSE_GROUPS = [
    {"an", "ang"}, {"en", "eng"}, {"in", "ing"},
    {"ian", "iang"}, {"uan", "uang"}, {"ong", "eng"},
    {"u", "v"}, {"un", "vn"}, {"ue", "ve"}, {"uan", "van"},
    {"ei", "ui"}, {"ou", "uo"}, {"ao", "ou"}, {"ai", "ei"},
    {"ia", "ie"}, {"iu", "ou"}, {"iu", "ui"}, {"ie", "ve"}, {"ie", "ue"},
    {"a", "e"}, {"o", "e"}, {"i", "v"},
]

INIT_CONFUSE = defaultdict(set)
for grp in INIT_CONFUSE_GROUPS:
    for a in grp:
        INIT_CONFUSE[a].update(grp - {a})

FINAL_CONFUSE = defaultdict(set)
for grp in FINAL_CONFUSE_GROUPS:
    for a in grp:
        FINAL_CONFUSE[a].update(grp - {a})


def parse_pinyin_syllables(py_str, n_han):
    """Split first reading of pinyin into list of (initial, final, tone, plain)."""
    py = str(py_str or "").split("/")[0].strip()
    py = unicodedata.normalize("NFC", py).lower().replace("u:", "ü")
    seq = []
    bounds = set()
    for part in re.split(r"[\s'’\-·,]+", py):
        if not part:
            continue
        for ch in part:
            if ch in TONE_MAP:
                b, t = TONE_MAP[ch]
                seq.append((b, t))
            elif ch in ("ü", "v"):
                seq.append(("v", 0))
            elif "a" <= ch <= "z":
                seq.append((ch, 0))
        bounds.add(len(seq))
    letters = "".join(c for c, _ in seq)
    if not letters:
        return []
    target_n = max(1, n_han)
    memo = {}

    def solve(i, k):
        if i == len(letters):
            return [] if k == 0 else None
        if k <= 0:
            return None
        key = (i, k)
        if key in memo:
            return memo[key]
        res = None
        for j in range(min(len(letters), i + 7), i, -1):
            if any(i < b < j for b in bounds):
                continue
            seg = letters[i:j]
            if not PY_SYL_RE.match(seg):
                continue
            rest = solve(j, k - 1)
            if rest is not None:
                res = [(i, j)] + rest
                break
        memo[key] = res
        return res

    spans = solve(0, target_n)
    if not spans and target_n > 1:
        spans = solve(0, target_n - 1)
    if not spans:
        # fallback: split by bounds
        spans = []
        prev = 0
        for b in sorted(bounds):
            if b > prev:
                spans.append((prev, b))
                prev = b
    out = []
    for i, j in spans:
        seg = seq[i:j]
        plain = "".join(c for c, _ in seg)
        tone = next((t for _, t in seg if t), 5)
        m = PY_SYL_RE.match(plain)
        ini = (m.group(1) or "") if m else ""
        fin = (m.group(2) or plain) if m else plain
        out.append((ini, fin, tone, plain))
    return out


def syl_distance(s1, s2):
    """Phonetic distance between two (ini, fin, tone, plain) tuples in [0, 2.2]."""
    i1, f1, t1, p1 = s1
    i2, f2, t2, p2 = s2
    if p1 == p2:
        return 0.0 if t1 == t2 else 0.14
    d = 0.0
    if i1 != i2:
        d += 0.28 if i2 in INIT_CONFUSE[i1] else 0.95
    if f1 != f2:
        d += 0.28 if f2 in FINAL_CONFUSE[f1] else 0.95
    if t1 != t2:
        d += 0.12
    return d


def py_exact_key(py_str):
    s = str(py_str or "").split("/")[0].strip().lower()
    s = unicodedata.normalize("NFC", s).replace("u:", "ü")
    return re.sub(r"[\s'’·\-]+", "", s)


def py_plain_key(syls):
    return "".join(s[3] for s in syls)


# -------------------- Curated visual / semantic knowledge --------------------
# Atomic & classic 形近字 clusters (especially for short/indivisible characters)
VISUAL_CLUSTERS = [
    "人入八大太犬天夫夭央", "己已巳巴色把爸吧爬怕肥", "未末木本禾术米来朱",
    "土士工干千于王玉主生", "日曰目白百自且旦旧由甲申电田",
    "牛午年手毛半平", "买买卖实头", "找我划戏伐成城诚", "住往注主柱驻",
    "免兔晚挽", "鸟乌岛鸣鸡鸭鹅", "刀力九几儿凡风凤", "贝见页负员",
    "今令冷领邻零", "外处各备", "石右左在有友布灰", "早草旱",
    "问间闻闪闷闹闲闯闭", "斤斥折拆析诉听近所新", "拔拨泼发废",
    "徒陡走足", "待侍持特诗寺等", "竞竟境镜", "辨辩瓣辫办",
    "采彩菜踩", "哀衰衷衣袋", "盲育忘忙望", "享亨京亮高",
    "戊戌戍戒成威", "候侯", "厉历励", "段锻断", "蓝篮览",
    "休体本", "微徽征", "晴睛清请情精静猜", "喝渴歇揭竭",
    "抓爬瓜爪", "低底纸抵氏", "传转专", "酒洒西晒", "陪部倍培赔",
    "棵颗课", "飘漂票标", "带常堂党赏尝掌", "像象", "座坐", "做作",
    "那哪", "他她它地池驰", "的得地", "再在", "向响享", "从众丛",
    "币巾市布帅师", "庆厌压庄床广", "全金余舍", "冰水永求",
    "茶菜草", "画书面", "孩该刻核", "试式识职织", "认让议记计纪许访设评证词译",
    "练炼拣东", "密蜜", "题提", "值置直真具", "既即", "决快块诀",
    "准谁推难堆维唯虽离", "播翻番", "熟热", "慢漫", "幅副福富",
    "馆管官", "架驾加", "奖酱浆", "测侧厕则", "误娱吴", "须需顺领顶预顿顾颜额",
    "留流", "报服", "期欺斯其", "健建律", "简间", "检检验险脸",
    "谈淡炎", "骄桥侨娇乔", "效郊较校交", "适括活话舌", "刮乱甜辞",
    "优忧犹尤龙", "仿访防放房旁方", "详样洋养羊", "错借惜醋散",
    "极级吸及", "功动助劲努", "现观视觉得", "运远近还这进送选边退追逃",
    "喝吃唱吹咬喊吐吵呼吸", "冷凉冻冰净决减", "跑跳踢踩踏跌跨跪",
    "推拉打抱挂拿指排掉摆搬换挑按接抽抓摇摸擦",
    "怕忙快慢恨悔懂惯慌惜惊", "河海湖江流洗泳澡湿满漏滴",
    "烧烤炒炸热熟煮烟灯炒", "花草茶菜药苹蓝蔬", "铁铜银错镜钟铅钢钱针",
    "狗猫猪猴狼狮狐", "衣裙裤补袜被衫", "病疼瘦痛痒症癌",
    "妈姐妹奶姑姨娘婚嫁", "家室客宿富寒察宁安全定宝实",
    "早晚明暗昨晴晒暖", "说讲话谈读请谢认谁课词",
    "因困国园圆图团围", "医区匹巨", "历压原厚厅厂厨",
    "轻软辆轮输转较载", "饭饱饿饺饼饮馆", "红绿蓝紫纸线练经结给绝统续",
    "笔笑等答算简箱篮筷签篇", "脑脚脸胖腰腿肚肤胜肥",
    "眼睡睛瞧盯睁眨瞄", "耳闻聊职聪联", "手拍打找",
    "分份纷粉盼盆", "包抱跑泡炮饱袍", "青清请情晴精静",
    "皮破坡波披被疲", "马妈吗骂码玛", "方房放防访仿旁",
    "主住注柱驻", "古故胡湖估姑苦居", "工红空功攻项",
    "中种忠钟冲肿", "分粉份纷", "巴把爸吧爬怕",
    "可哥歌河何呵奇", "白百伯拍怕迫泊", "艮很狠恨跟根银眼限退",
    "肖消销悄稍哨梢", "交较校郊效胶咬", "尧烧浇晓绕挠",
    "扁偏编遍篇骗", "莫摸模膜漠墓幕慕", "喿操澡燥噪",
    "辟避壁臂譬", "詹担胆淡站", "票漂飘标", "兆挑跳逃桃",
    "令冷零领邻铃龄", "元远玩完园院", "且姐租祖粗组助",
    "寺待持特诗等", "申伸神审电", "良浪狼朗娘", "仓创抢枪苍舱",
    "半伴拌胖判叛", "台抬治始胎", "者都赌堵煮著暑署",
    "反饭板版返贩叛", "曼慢漫", "每海梅悔敏", "昔借错惜醋腊",
    "周调雕稠", "胡湖糊蝴", "采菜彩踩", "复腹覆",
    "争挣睁净静", "成城诚盛", "正政整证症", "生胜姓性星醒",
    "见现观规视览", "去法却脚", "力历厉励", "合给答拿哈恰",
    "少沙纱炒吵秒抄妙", "干赶杆肝汗刊", "丁打订顶盯钉厅宁",
    "寸村对付过时导封射耐", "月明朋服期朝望朗",
    "木林森本末未村材杯板校桥桌椅树样格案梅梦检棵",
]

ANTONYM_PAIRS = [
    ("大", "小"), ("多", "少"), ("长", "短"), ("高", "矮"), ("高", "低"),
    ("胖", "瘦"), ("快", "慢"), ("早", "晚"), ("冷", "热"), ("新", "旧"),
    ("好", "坏"), ("对", "错"), ("真", "假"), ("深", "浅"), ("轻", "重"),
    ("宽", "窄"), ("厚", "薄"), ("远", "近"), ("左", "右"), ("前", "后"),
    ("上", "下"), ("里", "外"), ("来", "去"), ("进", "出"), ("开", "关"),
    ("买", "卖"), ("借", "还"), ("推", "拉"), ("问", "答"), ("哭", "笑"),
    ("赢", "输"), ("男", "女"), ("老", "少"), ("黑", "白"), ("公", "私"),
    ("有", "无"), ("生", "死"), ("升", "降"), ("增", "减"), ("正", "反"),
    ("东", "西"), ("南", "北"), ("甜", "苦"), ("香", "臭"), ("软", "硬"),
    ("干", "湿"), ("亮", "暗"), ("明", "暗"), ("静", "吵"), ("忙", "闲"),
    ("贵", "便宜"), ("白天", "晚上"), ("上午", "下午"), ("早上", "晚上"),
    ("今天", "明天"), ("今天", "昨天"), ("明天", "昨天"), ("今年", "去年"), ("今年", "明年"),
    ("开始", "结束"), ("成功", "失败"), ("增加", "减少"), ("同意", "反对"),
    ("安全", "危险"), ("简单", "复杂"), ("容易", "困难"), ("骄傲", "谦虚"),
    ("积极", "消极"), ("乐观", "悲观"), ("优点", "缺点"), ("节约", "浪费"),
    ("表扬", "批评"), ("保护", "破坏"), ("接受", "拒绝"), ("怀疑", "相信"),
    ("鼓励", "打击"), ("清楚", "模糊"), ("详细", "简略"), ("紧张", "放松"),
    ("支持", "反对"), ("允许", "禁止"), ("提前", "推迟"), ("扩大", "缩小"),
    ("提高", "降低"), ("上升", "下降"), ("进口", "出口"), ("胜利", "失败"),
    ("和平", "战争"), ("公开", "秘密"), ("主动", "被动"), ("直接", "间接"),
    ("具体", "抽象"), ("主观", "客观"), ("必然", "偶然"), ("暂时", "永久"),
    ("普遍", "特殊"), ("绝对", "相对"), ("严格", "宽松"), ("明显", "隐蔽"),
    ("稳定", "动荡"), ("先进", "落后"), ("热情", "冷淡"), ("认真", "马虎"),
    ("仔细", "粗心"), ("勇敢", "胆小"), ("聪明", "笨"), ("高兴", "难过"),
    ("开心", "伤心"), ("担心", "放心"), ("喜欢", "讨厌"), ("爱", "恨"),
    ("记得", "忘记"), ("出现", "消失"), ("离开", "到达"), ("出发", "到达"),
    ("上课", "下课"), ("上班", "下班"), ("上车", "下车"), ("起床", "睡觉"),
    ("打开", "关闭"), ("优点", "毛病"), ("收入", "支出"), ("盈利", "亏损"),
    ("前进", "后退"), ("集中", "分散"), ("统一", "分裂"), ("独立", "依赖"),
    ("富裕", "贫穷"), ("丰富", "贫乏"), ("坚强", "脆弱"), ("善良", "邪恶"),
    ("诚实", "虚伪"), ("勤劳", "懒惰"), ("礼貌", "粗鲁"), ("整齐", "凌乱"),
    ("干净", "脏"), ("安静", "热闹"), ("晴天", "阴天"), ("春天", "秋天"),
    ("夏天", "冬天"), ("爸爸", "妈妈"), ("哥哥", "弟弟"), ("姐姐", "妹妹"),
    ("爷爷", "奶奶"), ("老师", "学生"), ("医生", "病人"), ("丈夫", "妻子"),
    ("儿子", "女儿"), ("前面", "后面"), ("里面", "外面"), ("上面", "下面"),
    ("左边", "右边"), ("这里", "那里"), ("这个", "那个"), ("这些", "那些"),
    ("以前", "以后"), ("过去", "未来"), ("现在", "过去"), ("现在", "未来"),
    ("因为", "所以"), ("虽然", "但是"), ("不但", "而且"), ("如果", "就"),
    ("只有", "才"), ("只要", "就"), ("既然", "就"), ("即使", "也"),
    ("无论", "都"), ("不管", "都"), ("尽管", "还是"), ("宁可", "也不"),
]

# Radical normalization so simplified and traditional forms match
RAD_NORM = {
    "氵": "水", "氺": "水", "扌": "手", "忄": "心", "⺗": "心", "亻": "人",
    "讠": "言", "钅": "金", "饣": "食", "飠": "食", "纟": "糸", "糹": "糸",
    "艹": "艸", "辶": "辵", "灬": "火", "犭": "犬", "王": "玉", "刂": "刀",
    "攵": "攴", "礻": "示", "衤": "衣", "贝": "貝", "见": "見", "车": "車",
    "马": "馬", "鸟": "鳥", "鱼": "魚", "门": "門", "页": "頁", "风": "風",
    "飞": "飛", "长": "長", "麦": "麥", "齿": "齒", "龙": "龍", "龟": "龜",
    "⺮": "竹", "𥫗": "竹", "月": "肉", "⺝": "肉", "罒": "网", "𧾷": "足",
    "阝": "阜",
}

GENERIC_MORPHEMES = set("子儿的得了着过不一大小人们化性度力家者员生头面边上下前后里外中")

IDS_OPS = set("⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻")


def norm_rad(r):
    if not r:
        return ""
    if isinstance(r, list):
        r = r[0] if r else ""
    return RAD_NORM.get(r, r)


def extract_ids_parts(ids_str, compose_ids, depth=0):
    """Flatten IDS string into (top_op, direct_parts_set, deep_parts_set)."""
    if not ids_str:
        return "", set(), set()
    if isinstance(ids_str, list):
        top_op = ids_str[0] if ids_str and ids_str[0] in IDS_OPS else ""
        parts = [p for p in ids_str[1:] if p]
    else:
        top_op = ids_str[0] if ids_str[0] in IDS_OPS else ""
        parts = [ch for ch in ids_str if ch not in IDS_OPS and not ch.isspace()]
    direct = set()
    deep = set()
    for p in parts:
        # split compound sub-strings
        subchars = [c for c in p if c not in IDS_OPS and not c.isspace()]
        for c in subchars:
            nr = RAD_NORM.get(c, c)
            direct.add(nr)
            deep.add(nr)
            if depth < 1 and c in compose_ids:
                _, _, subdeep = extract_ids_parts(compose_ids[c], compose_ids, depth + 1)
                deep.update(subdeep)
    return top_op, direct, deep


# -------------------- Meaning normalization & anti-ambiguity --------------------
PAREN_RE = re.compile(r"\([^)]*\)|（[^）]*）|\[[^\]]*\]")
SPLIT_RE = re.compile(r"[·•,;/、|\n]+")
TH_STOP = {"การ", "ความ", "อย่าง", "ที่", "ใน", "ของ", "และ", "หรือ", "เป็น", "มี", "ได้", "ให้", "ใช้", "แสดง", "คำ", "เช่น", "สิ่ง", "คน", "ตัว", "อัน", "ไป", "มา", "อยู่"}
EN_STOP = {"to", "a", "an", "the", "be", "of", "in", "on", "at", "for", "with", "by", "or", "and", "as", "is", "are", "from", "into", "about", "one", "something", "someone", "sb", "sth"}


def extract_gloss_sets(m_dict):
    """Return (th_core_set, en_core_set, semantic_keywords_set) for anti-ambiguity and semantic overlap."""
    th_core = set()
    en_core = set()
    keywords = set()
    for lang in ("th", "en"):
        raw = str((m_dict or {}).get(lang) or "").strip().lower()
        if not raw:
            continue
        clean = PAREN_RE.sub(" ", raw)
        # remove Thai "เช่น ..." trailing examples
        clean = re.sub(r"เช่น.*$", "", clean)
        clean = re.sub(r"\be\.g\..*$", "", clean)
        for seg in SPLIT_RE.split(clean):
            s = seg.strip(" .!?\"'…—-")
            if not s:
                continue
            if lang == "en":
                s2 = re.sub(r"^(to|a|an|the|be)\s+", "", s).strip()
                if len(s2) >= 2:
                    en_core.add(s2)
                for tok in re.findall(r"[a-z]{3,}", s2):
                    if tok not in EN_STOP:
                        keywords.add("en:" + tok)
            else:
                s2 = re.sub(r"^(การ|ความ|อย่าง)", "", s).strip()
                if len(s2) >= 2:
                    th_core.add(s2)
                if len(s) >= 2:
                    th_core.add(s)
                for tok in re.findall(r"[\u0e00-\u0e7f]{2,}", s):
                    if tok not in TH_STOP:
                        keywords.add("th:" + tok)
    return th_core, en_core, keywords


NEAR_STOP = {"กัน", "ได้รับ", "ทำให้", "ไม่", "ทั้ง", "ยิ่ง", "มาก", "อื่น", "ใช้", "บาง", "นั่น", "ออกไป", "อยู่", "เป็น", "ให้",
             "etc", "how", "way", "more", "used", "one's", "oneself"}


def near_segs(m_dict):
    """Meaning pieces of a word, both languages, for near_same(). Same rules as nearSegs() in js/games.js."""
    out = set()
    for lang in ("th", "en"):
        raw = PAREN_RE.sub(" ", str((m_dict or {}).get(lang) or "").lower())
        raw = re.sub(r"เช่น.*$|\be\.g\..*$", "", raw)
        for x in re.split(r"[·•,;/、|\n…—]+|หรือ|และ|\s+" if lang == "th" else r"[·•,;/、|\n…—]+|\bor\b|\band\b", raw):
            x = x.strip(" .!?\"'-")
            if lang == "th":
                x = re.sub(r"^(การ|ความ|อย่าง|ที่|ถูก)(?=.{3})", "", x)
            else:
                x = re.sub(r"^((to|a|an|the|be|very|sb|sth)\s+)+", "", x).strip()
            if len(x) >= 3 and x not in NEAR_STOP:
                out.add(lang[0] + x)
    return out


def near_same(a, b):
    """True when two words share a meaning piece in Thai or English (อ้อนวอน / อ้อนวอนขอ counts as shared):
    such a word is a second right answer in a choose-the-meaning question, not a distractor (官僚 / 官吏)."""
    if a & b:
        return True
    for x in a:
        for y in b:
            if x[0] != "t" or y[0] != "t":
                continue
            s, l = (x[1:], y[1:]) if len(x) <= len(y) else (y[1:], x[1:])
            if len(s) >= 5 and len(s) / len(l) >= 0.8 and (l.startswith(s) or l.endswith(s)):
                return True
    return False


def load_js_json(path, var_pattern):
    s = open(path, encoding="utf-8").read()
    m = re.search(var_pattern, s)
    if not m:
        raise ValueError(f"Marker {var_pattern} not found in {path}")
    obj, _ = json.JSONDecoder().raw_decode(s, m.end())
    return obj


def load_gbook_confuse():
    s = open(os.path.join(APP, "js", "gbook.js"), encoding="utf-8").read()
    m = re.search(r"const CONFUSE\s*=\s*\{", s)
    if not m:
        return {}
    # find matching closing brace
    i = m.end() - 1
    depth = 0
    end = i
    for k in range(i, len(s)):
        if s[k] == "{":
            depth += 1
        elif s[k] == "}":
            depth -= 1
            if depth == 0:
                end = k + 1
                break
    block = s[i:end]
    out = {}
    for km in re.finditer(r"'([^']+)'\s*:\s*\[([^\]]+)\]", block):
        key = km.group(1)
        vals = re.findall(r"'([^']+)'", km.group(2))
        if vals:
            out[key] = vals
    return out


def main():
    t0 = time.time()
    print("[1/6] Loading datasets...")
    hsk_path = os.path.join(DATA, "hsk.js")
    hsk_raw = open(hsk_path, encoding="utf-8", newline="").read()
    mark_idx = hsk_raw.index(MARK)
    hsk_head = hsk_raw[:mark_idx]
    hsk_data, _ = json.JSONDecoder().raw_decode(hsk_raw, mark_idx + len(MARK))

    words = hsk_data["words"]
    print(f"  Loaded {len(words)} words from data/hsk.js")

    compose_ids = load_js_json(os.path.join(DATA, "compose.js"), r"window\.OFFY_COMPOSE\s*=\s*").get("ids", {})
    synonyms = load_js_json(os.path.join(DATA, "synonyms.js"), r"window\.OFFY_SYNONYMS\s*=\s*")
    poly = load_js_json(os.path.join(DATA, "poly.js"), r"window\.OFFY_POLY\s*=\s*").get("c", {})
    gbook_confuse = load_gbook_confuse()

    # Load all char info from data/vocab/hsk1..7.js
    char_info = {}
    for lv in range(1, 8):
        vp = os.path.join(DATA, "vocab", f"hsk{lv}.js")
        if not os.path.exists(vp):
            continue
        txt = open(vp, encoding="utf-8").read()
        idx = txt.find("var d=") + 6
        obj, _ = json.JSONDecoder().raw_decode(txt, idx)
        for ch, info in (obj.get("chars") or {}).items():
            char_info[ch] = info
    print(f"  Loaded {len(char_info)} chars from vocab packs, {len(compose_ids)} IDS from compose.js")
    print(f"  Loaded {len(synonyms)} VOL.12 groups, {len(gbook_confuse)} gbook CONFUSE keys, {len(poly)} polyphones")

    # -------------------- Step 2: Build character visual similarity table --------------------
    print("[2/6] Building character visual similarity graph (形近字)...")
    # Collect all HSK characters
    all_han = set()
    for w in words:
        for ch in w["zh"]:
            if "\u3400" <= ch <= "\u9fff":
                all_han.add(ch)

    # Pre-index visual features per char
    c_feat = {}
    by_pho = defaultdict(set)
    by_rad = defaultdict(set)
    by_part = defaultdict(set)
    cluster_neighbors = defaultdict(set)

    for cl in VISUAL_CLUSTERS:
        chars = [c for c in cl if c in all_han]
        for c in chars:
            cluster_neighbors[c].update(chars)
            cluster_neighbors[c].discard(c)

    for ch in all_han:
        info = char_info.get(ch, {})
        rad = norm_rad(info.get("rad"))
        pho = info.get("pho") or ""
        sem = norm_rad(info.get("sem"))
        strokes = info.get("strokes") or 0
        ids_src = info.get("ids") or compose_ids.get(ch)
        op, direct, deep = extract_ids_parts(ids_src, compose_ids)
        c_feat[ch] = (rad, pho, sem, strokes, op, direct, deep)
        if pho:
            by_pho[pho].add(ch)
        if rad:
            by_rad[rad].add(ch)
        for p in direct:
            if p != rad:  # non-radical component is super informative (often phonetic or structural core)
                by_part[p].add(ch)

    char_sim = {}  # ch -> dict {other: score}
    sim_export = {}  # ch -> compact string of top 8 lookalikes

    for ch in all_han:
        rad1, pho1, sem1, str1, op1, dir1, deep1 = c_feat[ch]
        cands = set(cluster_neighbors.get(ch, ()))
        if pho1:
            cands.update(by_pho[pho1])
        for p in dir1:
            if p != rad1 and len(by_part[p]) <= 120:
                cands.update(by_part[p])
        if rad1 and len(by_rad[rad1]) <= 140:
            cands.update(by_rad[rad1])
        cands.discard(ch)

        scored = {}
        for o in cands:
            rad2, pho2, sem2, str2, op2, dir2, deep2 = c_feat[o]
            sc = 0.0
            if o in cluster_neighbors.get(ch, ()):
                sc += 11.0
            if pho1 and pho1 == pho2:
                sc += 10.5
            # Shared non-radical direct components
            shared_dir = (dir1 & dir2) - ({rad1} if rad1 and rad1 == rad2 else set())
            if shared_dir:
                sc += 8.5 * min(2, len(shared_dir))
                if op1 and op1 == op2:
                    sc += 2.0
            # Deep IDS Jaccard overlap
            if deep1 and deep2:
                union = deep1 | deep2
                inter = deep1 & deep2
                if union and inter:
                    jac = len(inter) / len(union)
                    if jac >= 0.4:
                        sc += 8.0 * jac
            # Same radical / semantic + close stroke count
            if (rad1 and rad1 == rad2) or (sem1 and sem1 == sem2):
                if str1 and str2 and abs(str1 - str2) <= 2:
                    sc += 3.5
                elif str1 and str2 and abs(str1 - str2) <= 4:
                    sc += 1.5
            # Stroke proximity bonus when already visually close
            if sc >= 5.0 and str1 and str2:
                diff = abs(str1 - str2)
                if diff == 0:
                    sc += 2.2
                elif diff == 1:
                    sc += 1.5
                elif diff == 2:
                    sc += 0.6
            if sc >= 4.0:
                scored[o] = round(sc, 2)

        if scored:
            top = sorted(scored.items(), key=lambda kv: (-kv[1], kv[0]))[:16]
            char_sim[ch] = dict(top)
            sim_export[ch] = "".join(k for k, _ in top[:8])

    print(f"  Built visual similarity for {len(char_sim)}/{len(all_han)} chars (exported sim keys: {len(sim_export)})")

    # -------------------- Step 3: Index all words --------------------
    print("[3/6] Indexing words, phonology, topics, synonyms, polyphones...")
    # Deduplicate by zh while keeping lowest level & combined metadata
    zh_to_idx = {}
    w_meta = []
    for idx, w in enumerate(words):
        zh = w["zh"]
        han = [c for c in zh if "\u3400" <= c <= "\u9fff"]
        syls = parse_pinyin_syllables(w.get("py", ""), len(han))
        exact_py = py_exact_key(w.get("py", ""))
        plain_py = py_plain_key(syls)
        pos_set = set(w.get("p") or [])
        topics = set(w.get("t") or [])
        lvl = int(w.get("lvl") or 7)
        th_core, en_core, kw_set = extract_gloss_sets(w.get("m") or {})
        is_aa = (len(han) == 2 and han[0] == han[1])
        is_aabb = (len(han) == 4 and han[0] == han[1] and han[2] == han[3])
        meta = {
            "idx": idx,
            "zh": zh,
            "han": han,
            "han_set": set(han),
            "len": len(zh),
            "lvl": lvl,
            "pos": pos_set,
            "topics": topics,
            "syls": syls,
            "exact_py": exact_py,
            "plain_py": plain_py,
            "near": near_segs(w.get("m") or {}),
            "th_core": th_core,
            "en_core": en_core,
            "kw": kw_set,
            "is_aa": is_aa,
            "is_aabb": is_aabb,
        }
        w_meta.append(meta)
        if zh not in zh_to_idx:
            zh_to_idx[zh] = idx

    # Build lookup inverted indexes
    topics_dict = hsk_data.get("topics") or {}
    # Normalize level-specific topic IDs (e.g. t3-1-10, t3-2-09, t3-3-06 -> same semantic label '意愿感受')
    topic_norm = {}
    for tid, tinfo in topics_dict.items():
        if isinstance(tinfo, list) and len(tinfo) >= 4:
            topic_norm[tid] = f"{tinfo[1]}|{tinfo[2]}|{tinfo[3]}"
        else:
            topic_norm[tid] = tid

    by_zh_all = defaultdict(list)
    by_char = defaultdict(list)
    by_topic = defaultdict(list)
    by_plain_py = defaultdict(list)
    by_first_syl = defaultdict(list)
    by_pos_len_lvl = defaultdict(list)
    by_kw = defaultdict(list)

    for m in w_meta:
        i = m["idx"]
        # Replace level-bound topic IDs with cross-level normalized semantic topics
        m["topics"] = {topic_norm.get(t, t) for t in m["topics"]}
        by_zh_all[m["zh"]].append(i)
        for ch in m["han_set"]:
            by_char[ch].append(i)
        for t in m["topics"]:
            by_topic[t].append(i)
        if m["plain_py"]:
            by_plain_py[m["plain_py"]].append(i)
        if m["syls"]:
            by_first_syl[(len(m["syls"]), m["syls"][0][0], m["syls"][0][1])].append(i)
            # Also bucket by confused initial/final for first syllable
        for p in (m["pos"] or {"_"}):
            by_pos_len_lvl[(p, m["len"], m["lvl"])].append(i)
        for kw in m["kw"]:
            by_kw[kw].append(i)

    # Topic IDF weights
    topic_idf = {t: 1.0 / math.log2(2.0 + len(ids)) for t, ids in by_topic.items()}
    kw_idf = {k: 1.0 / math.log2(2.0 + len(ids)) for k, ids in by_kw.items() if len(ids) <= 350}

    # Curated confusable adjacency
    curated_adj = defaultdict(set)
    for g in synonyms:
        ws = [x for x in g.get("words", []) if x in zh_to_idx]
        for a in ws:
            for b in ws:
                if a != b:
                    curated_adj[a].add(b)
    for a, bs in gbook_confuse.items():
        if a in zh_to_idx:
            for b in bs:
                if b in zh_to_idx and b != a:
                    # Directed only, and require same length or same POS so fillers don't pollute unrelated words
                    am, bm = w_meta[zh_to_idx[a]], w_meta[zh_to_idx[b]]
                    if (am["pos"] & bm["pos"]) or (am["len"] == bm["len"] and am["lvl"] == bm["lvl"]):
                        curated_adj[a].add(b)

    # Antonym adjacency
    antonym_adj = defaultdict(set)
    for a, b in ANTONYM_PAIRS:
        if a in zh_to_idx and b in zh_to_idx:
            antonym_adj[a].add(b)
            antonym_adj[b].add(a)

    # Reversal (AB <-> BA) adjacency
    reversal_adj = defaultdict(set)
    for zh in zh_to_idx:
        if len(zh) == 2 and zh[0] != zh[1]:
            rev = zh[1] + zh[0]
            if rev in zh_to_idx:
                reversal_adj[zh].add(rev)

    # Polyphone traps: words sharing a polyphonic char with DIFFERENT readings
    poly_traps = defaultdict(set)
    for ch, pinfo in poly.items():
        readings = pinfo.get("r") or []
        if len(readings) < 2:
            continue
        # Map each reading to its words in our index
        reading_groups = []
        for r in readings:
            # r[4] is list of app ids like ["3:了解:liǎojiě", ...]
            app_ids = r[4] if len(r) > 4 and isinstance(r[4], list) else []
            zhs = []
            for aid in app_ids:
                parts = str(aid).split(":")
                if len(parts) >= 2 and parts[1] in zh_to_idx:
                    zhs.append(parts[1])
            if zhs:
                reading_groups.append(zhs)
        for g1_i in range(len(reading_groups)):
            for g2_i in range(len(reading_groups)):
                if g1_i == g2_i:
                    continue
                for w1 in reading_groups[g1_i]:
                    for w2 in reading_groups[g2_i]:
                        if w1 != w2:
                            poly_traps[w1].add(w2)

    # Helper: phonetic bucket for fast candidate retrieval
    # Index words by (syl_len, loose_first_initial_group, loose_first_final_group)
    by_syl_len = defaultdict(list)
    for m in w_meta:
        if m["syls"]:
            by_syl_len[len(m["syls"])].append(m["idx"])

    # Also map each word's primary syllable key for fast minimal-pair search
    by_syl_slot = defaultdict(list)  # (syl_len, slot_idx, ini, fin) -> [word_idx]
    for m in w_meta:
        sl = len(m["syls"])
        for k, (ini, fin, _, _) in enumerate(m["syls"]):
            by_syl_slot[(sl, k, ini, fin)].append(m["idx"])

    def meanings_collide(m1, m2):
        """True if two words have exact overlapping primary Thai glosses (or EN if TH absent)."""
        if m1["th_core"] and m2["th_core"]:
            return bool(m1["th_core"] & m2["th_core"])
        if m1["en_core"] and m2["en_core"]:
            return bool(m1["en_core"] & m2["en_core"])
        return False

    def level_allowed(w_lvl, c_lvl):
        """HSK 1-4 MUST draw from HSK 1-4 so locked builds always have 100% valid distractors."""
        if w_lvl <= 4:
            return c_lvl <= 4
        return True

    # -------------------- Step 4: Score candidates for every word --------------------
    print("[4/6] Scoring multi-axis distractors for all 8,050 words...")
    global_usage = Counter()
    tag_stats = Counter()
    results_q = [None] * len(words)

    for m in w_meta:
        idx = m["idx"]
        zh = m["zh"]
        w_lvl = m["lvl"]
        w_len = m["len"]
        w_pos = m["pos"]
        w_han = m["han"]
        w_syls = m["syls"]
        sl = len(w_syls)

        # Gather focused candidate set (~150-400 high-signal words instead of all 8,050)
        cand_ids = set()

        # 1) Curated synonyms, reversals, antonyms, polyphones
        for ozh in (curated_adj.get(zh, set()) | reversal_adj.get(zh, set()) |
                    antonym_adj.get(zh, set()) | poly_traps.get(zh, set())):
            cand_ids.update(by_zh_all.get(ozh, ()))

        # 2) Shared characters
        for ch in m["han_set"]:
            ids = by_char[ch]
            if len(ids) <= 220:
                cand_ids.update(ids)
            else:
                # For super common chars (不, 一, 的, 人), prefer same length & nearby level
                cand_ids.update(i for i in ids if w_meta[i]["len"] == w_len and abs(w_meta[i]["lvl"] - w_lvl) <= 2)

        # 3) Visual lookalike chars (形近字)
        for pos_i, ch in enumerate(w_han):
            sims = char_sim.get(ch)
            if not sims:
                continue
            for sim_ch in list(sims.keys())[:10]:
                for ci in by_char.get(sim_ch, ()):
                    cm = w_meta[ci]
                    if cm["len"] == w_len and level_allowed(w_lvl, cm["lvl"]):
                        # At least matching position or 1-char word
                        if w_len == 1 or (pos_i < len(cm["han"]) and cm["han"][pos_i] == sim_ch):
                            cand_ids.add(ci)

        # 4) Same micro-topics
        for t in m["topics"]:
            ids = by_topic[t]
            if len(ids) <= 250:
                cand_ids.update(ids)
            else:
                cand_ids.update(i for i in ids if w_meta[i]["len"] == w_len and (w_meta[i]["pos"] & w_pos))

        # 5) Same plain pinyin (tone minimal pairs) + phonetic near-neighbors
        if m["plain_py"]:
            cand_ids.update(by_plain_py[m["plain_py"]])
        if sl >= 1:
            # Match at least one exact or confused syllable at same position
            for k, (ini, fin, _, _) in enumerate(w_syls):
                # exact syllable at slot k
                exact_list = by_syl_slot.get((sl, k, ini, fin), ())
                if len(exact_list) <= 180:
                    cand_ids.update(exact_list)
                else:
                    cand_ids.update(i for i in exact_list if abs(w_meta[i]["lvl"] - w_lvl) <= 2)
                # confused initial + same final
                for c_ini in INIT_CONFUSE.get(ini, ()):
                    lst = by_syl_slot.get((sl, k, c_ini, fin), ())
                    if len(lst) <= 80:
                        cand_ids.update(lst)
                    else:
                        cand_ids.update(i for i in lst if abs(w_meta[i]["lvl"] - w_lvl) <= 1)
                # same initial + confused final
                for c_fin in FINAL_CONFUSE.get(fin, ()):
                    lst = by_syl_slot.get((sl, k, ini, c_fin), ())
                    if len(lst) <= 80:
                        cand_ids.update(lst)
                    else:
                        cand_ids.update(i for i in lst if abs(w_meta[i]["lvl"] - w_lvl) <= 1)

        # 6) Semantic keyword overlap (top-IDF keywords only)
        top_kws = sorted([kw for kw in m["kw"] if kw in kw_idf], key=lambda k: -kw_idf[k])[:6]
        for kw in top_kws:
            for ci in by_kw[kw]:
                cm = w_meta[ci]
                if cm["len"] == w_len and (cm["pos"] & w_pos) and level_allowed(w_lvl, cm["lvl"]):
                    cand_ids.add(ci)

        # 7) Fallback same POS + same len + nearby level so pool is never starved
        for p in (w_pos or {"_"}):
            for dl in (0, -1, 1, -2, 2):
                lv2 = w_lvl + dl
                if 1 <= lv2 <= 7 and level_allowed(w_lvl, lv2):
                    lst = by_pos_len_lvl.get((p, w_len, lv2), ())
                    if len(lst) <= 120:
                        cand_ids.update(lst)
                    else:
                        # deterministic slice rotated by idx for spread
                        step = max(1, len(lst) // 80)
                        cand_ids.update(lst[(idx % step)::step][:80])

        # Score every candidate across 4 orthogonal axes: c, v, s, p
        buckets = {"c": [], "v": [], "s": [], "p": []}
        best_overall = {}  # ozh -> (total_score, best_tag, c_sc, v_sc, s_sc, p_sc)

        seen_zh = {zh}
        for ci in cand_ids:
            cm = w_meta[ci]
            ozh = cm["zh"]
            if ozh in seen_zh:
                continue
            if not level_allowed(w_lvl, cm["lvl"]):
                continue
            if meanings_collide(m, cm):
                continue
            seen_zh.add(ozh)

            c_sc = 0.0
            v_sc = 0.0
            s_sc = 0.0
            p_sc = 0.0

            same_len = (cm["len"] == w_len)
            same_pos = bool(cm["pos"] & w_pos) if (cm["pos"] and w_pos) else False
            lvl_diff = abs(cm["lvl"] - w_lvl)

            # Level fit modifier
            if lvl_diff == 0:
                lvl_mod = 6.0
            elif lvl_diff == 1:
                lvl_mod = 4.0
            elif lvl_diff == 2:
                lvl_mod = 0.5
            else:
                lvl_mod = -6.0 if (w_lvl >= 5 and cm["lvl"] <= 2) else -3.0

            len_mod = 9.0 if same_len else -8.0
            pos_mod = 14.0 if same_pos else -18.0

            # --- Axis C: Curated / Reversal ---
            if ozh in reversal_adj.get(zh, ()):
                c_sc += 72.0
            if ozh in curated_adj.get(zh, ()):
                c_sc += 64.0 + (6.0 if same_len else 0.0) + (8.0 if same_pos else -10.0)

            # --- Axis V: Shared morpheme + Character Visual (形近字) ---
            shared_chars = m["han_set"] & cm["han_set"]
            if shared_chars:
                pos_hits = 0
                non_gen_hits = 0
                for ch in shared_chars:
                    if ch not in GENERIC_MORPHEMES:
                        non_gen_hits += 1
                if same_len:
                    for a, b in zip(w_han, cm["han"]):
                        if a == b:
                            pos_hits += 1
                if non_gen_hits:
                    v_sc += 26.0 * min(2, non_gen_hits) + (10.0 if pos_hits else 0.0)
                else:
                    v_sc += 11.0 * min(2, len(shared_chars)) + (5.0 if pos_hits else 0.0)
                if same_len:
                    v_sc += 8.0

            # Character-by-character 形近字 visual similarity (STRICT: 1-char words, OR multi-char with ONLY 1 char differing!)
            # Never match 2-char words where BOTH chars differ (prevents false positives like 难过 -> 准时!)
            if same_len and len(w_han) == len(cm["han"]) and len(w_han) > 0:
                vis_scores = []
                for a, b in zip(w_han, cm["han"]):
                    if a != b:
                        vis_scores.append(char_sim.get(a, {}).get(b, 0.0))
                diff_pos = len(vis_scores)
                if diff_pos == 1 and vis_scores[0] >= 8.0:
                    if w_len == 1:
                        v_sc += vis_scores[0] * 2.6
                    else:
                        # All other chars are IDENTICAL + this 1 char looks super similar (e.g. 眼睛/眼镜, 清楚/请假)
                        v_sc += vis_scores[0] * 2.4

            # Structural reduplication bonus (AA <-> AA like 爸爸/妈妈/哥哥, AABB <-> AABB)
            if (m["is_aa"] and cm["is_aa"] and same_pos) or (m["is_aabb"] and cm["is_aabb"]):
                v_sc += 20.0 + (10.0 if (m["topics"] & cm["topics"]) else 0.0)

            if v_sc > 0:
                v_sc += lvl_mod + (12.0 if same_pos else -10.0) + (6.0 if (m["topics"] & cm["topics"]) else 0.0)

            # --- Axis S: Semantic / Micro-topic / Antonym / Keyword (STRICT same POS when POS is known!) ---
            has_pos = bool(w_pos and cm["pos"] and ("—" not in w_pos))
            if (not has_pos) or same_pos:
                if ozh in antonym_adj.get(zh, ()):
                    s_sc += 52.0
                shared_topics = m["topics"] & cm["topics"]
                if shared_topics:
                    # Downweight overly broad catch-all topics (>140 words)
                    t_score = sum(topic_idf[t] * (0.45 if len(by_topic[t]) > 140 else 1.0) for t in shared_topics)
                    s_sc += min(38.0, t_score * 115.0)
                shared_kw = (m["kw"] & cm["kw"])
                if shared_kw:
                    k_score = sum(kw_idf.get(k, 0.0) for k in shared_kw)
                    s_sc += min(30.0, k_score * 64.0)
                if s_sc > 0 or (same_pos and same_len and lvl_diff <= 1):
                    s_sc += pos_mod + len_mod + lvl_mod

            # --- Axis P: Phonological / Tone Minimal Pair / Polyphone (STRICT: whole-word similarity!) ---
            exact_homophone = (m["exact_py"] and m["exact_py"] == cm["exact_py"])
            if ozh in poly_traps.get(zh, ()) and not exact_homophone:
                p_sc += 46.0 + (8.0 if same_len else 0.0) + (6.0 if same_pos else 0.0)
            if not exact_homophone and sl > 0 and len(cm["syls"]) == sl:
                if m["plain_py"] and m["plain_py"] == cm["plain_py"]:
                    # Same sounds across ALL syllables, different tones! (买/卖, 眼睛/眼镜, 练习/联系)
                    p_sc += 64.0 + (8.0 if same_pos else 0.0)
                else:
                    dists = [syl_distance(a, b) for a, b in zip(w_syls, cm["syls"])]
                    avg_d = sum(dists) / sl
                    max_d = max(dists)
                    # Require WHOLE word to sound close — never match just syllable #1 while syllable #2 is totally unrelated!
                    if avg_d <= 0.34 and max_d <= 0.65:
                        p_sc += (0.55 - avg_d) * 105.0
                    elif sl == 1 and avg_d <= 0.42:
                        p_sc += (0.55 - avg_d) * 78.0
                    elif sl >= 2 and avg_d <= 0.48 and same_pos and max_d <= 0.85:
                        p_sc += (0.60 - avg_d) * 60.0
                if p_sc > 0:
                    p_sc += lvl_mod * 0.6 + (6.0 if same_pos else -4.0) + (4.0 if same_len else 0.0)

            # Soft anti-spam damping for heavily overused distractors (skip for curated/reversal/shared-char!)
            use_cnt = global_usage[ozh]
            if use_cnt > 18 and c_sc == 0 and not shared_chars:
                damp = 1.0 / (1.0 + (use_cnt - 18) * 0.045)
                v_sc *= damp
                s_sc *= damp
                p_sc *= damp

            if c_sc >= 22:
                buckets["c"].append((c_sc, ozh))
            if v_sc >= 18:
                buckets["v"].append((v_sc, ozh))
            if s_sc >= 16:
                buckets["s"].append((s_sc, ozh))
            if p_sc >= 22:
                buckets["p"].append((p_sc, ozh))

            # Composite score: rewards multi-axis traps (e.g. BOTH visual AND semantic, or visual AND phonetic!)
            axes = sorted([c_sc, v_sc, s_sc, p_sc], reverse=True)
            total = axes[0] + axes[1] * 0.45 + axes[2] * 0.2
            if total > 0:
                # Pick dominant tag
                best_tag = max(
                    [("c", c_sc), ("v", v_sc), ("s", s_sc), ("p", p_sc)],
                    key=lambda kv: kv[1],
                )[0]
                best_overall[ozh] = (total, best_tag, c_sc, v_sc, s_sc, p_sc)

        # Select balanced top 12 distractors (rich pool for anti-pattern rotation!)
        chosen = []
        chosen_zh = set()
        # Track chosen core meanings so no two distractors share identical gloss either
        chosen_th = set(m["th_core"])
        chosen_en = set(m["en_core"])

        def try_add(ozh, tag):
            if ozh in chosen_zh:
                return False
            om = w_meta[zh_to_idx[ozh]]
            if near_same(m["near"], om["near"]):
                return False
            if om["th_core"] and chosen_th:
                if om["th_core"] & chosen_th:
                    return False
            elif om["en_core"] and chosen_en:
                if om["en_core"] & chosen_en:
                    return False
            chosen.append(f"{tag}{ozh}")
            chosen_zh.add(ozh)
            chosen_th.update(om["th_core"])
            chosen_en.update(om["en_core"])
            global_usage[ozh] += 1
            tag_stats[tag] += 1
            return True

        for tag, quota in (("c", 3), ("v", 4), ("s", 5), ("p", 2)):
            b = sorted(buckets[tag], key=lambda x: (-x[0], x[1]))
            added = 0
            for _, ozh in b:
                if added >= quota or len(chosen) >= 12:
                    break
                if try_add(ozh, tag):
                    added += 1

        # Fill remaining slots up to 12 from highest composite overall
        if len(chosen) < 12:
            ranked = sorted(best_overall.items(), key=lambda kv: (-kv[1][0], kv[0]))
            for ozh, (_, best_tag, *_rest) in ranked:
                if len(chosen) >= 12:
                    break
                try_add(ozh, best_tag)

        results_q[idx] = chosen

    # -------------------- Step 5: Write updated data/hsk.js & run split_hsk.py --------------------
    print("[5/6] Writing data/hsk.js and running tools/split_hsk.py...")
    for idx, w in enumerate(words):
        w["q"] = results_q[idx]
    hsk_data["sim"] = sim_export

    out_json = json.dumps(hsk_data, ensure_ascii=False, separators=(",", ":"))
    with open(hsk_path, "w", encoding="utf-8", newline="") as f:
        f.write(hsk_head + MARK + out_json + ";\n")

    subprocess.run([sys.executable, os.path.join(APP, "tools", "split_hsk.py")], check=True)

    # -------------------- Step 6: Print audit report --------------------
    print("\n[6/6] Audit Report:")
    total_pairs = same_pos = same_lvl = near_lvl = same_len = same_topic = share_char = 0
    for m in w_meta:
        for item in results_q[m["idx"]]:
            ozh = item[1:]
            cm = w_meta[zh_to_idx[ozh]]
            total_pairs += 1
            if m["pos"] & cm["pos"]:
                same_pos += 1
            if m["lvl"] == cm["lvl"]:
                same_lvl += 1
            if abs(m["lvl"] - cm["lvl"]) <= 1:
                near_lvl += 1
            if m["len"] == cm["len"]:
                same_len += 1
            if m["topics"] & cm["topics"]:
                same_topic += 1
            if m["han_set"] & cm["han_set"]:
                share_char += 1

    print(f"  Total words: {len(words)}, total distractor links: {total_pairs} (avg {total_pairs/len(words):.2f}/word)")
    print(f"  Tag mix: {dict(tag_stats)}")
    print(f"  same_pos:   {same_pos/total_pairs*100:.1f}%")
    print(f"  same_lvl:   {same_lvl/total_pairs*100:.1f}%  (within ±1 lvl: {near_lvl/total_pairs*100:.1f}%)")
    print(f"  same_len:   {same_len/total_pairs*100:.1f}%")
    print(f"  same_topic: {same_topic/total_pairs*100:.1f}%")
    print(f"  share_char: {share_char/total_pairs*100:.1f}%")
    print(f"  Top 10 most used distractors: {global_usage.most_common(10)}")

    samples = ["爸爸", "八", "白天", "包子", "爱", "杯子", "担心", "了解", "认识", "眼睛", "买", "牛奶", "按摩", "哀求", "挨家挨户"]
    print("\n  Sample words (BEFORE was random/unrelated):")
    for s_zh in samples:
        if s_zh in zh_to_idx:
            i = zh_to_idx[s_zh]
            w = words[i]
            print(f"    {s_zh} (HSK {w['lvl']} · {w['m'].get('th','')[:22]}): {w['q']}")
    print(f"\nDone in {time.time() - t0:.2f}s")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
