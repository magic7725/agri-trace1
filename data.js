/* =========================================================
   数据层 - 农产品 / 溯源 / 新闻 / 农业百科
   说明：接入本地 SQLite 后端后，页面加载时由服务端把数据库快照
   注入 window.__BOOT__；后台编辑经 /api/save 持久化到数据库。
   （API_BASE 与 apiAuthHeaders 定义在 auth.js，两个页面都加载）
   ========================================================= */

/**
 * 溯源流程节点生成器
 * 每个产品都有一个完整的"从田间到餐桌"流转轨迹。
 * type 决定各环节名称与农事细节：
 *   plant=种植  breed=养殖  aqua=水产  fungus=菌菇
 *   tea=茶叶   honey=蜂产  nut=坚果    dairy=乳品
 */
function makeJourney(name, origin, pack, type = "plant") {
  const T = {
    /* ---------- 种植类（粮食 / 果蔬） ---------- */
    plant: [
      { stage: "播种育苗", time: "2026-03-12 08:20", location: `${origin} 育苗基地`, operator: "基地农户 张师傅", note: "用审定过的品种，浸种催芽后下地。底肥以腐熟有机肥为主，配少量专用肥，化学农药不用。", env: "苗床土温 16℃ · 湿度 70%" },
      { stage: "田间生长", time: "2026-05-08 10:00", location: `${origin} 田间`, operator: "农技员 李工", note: "生长期水肥按需补给，天旱时滴灌补墒。田里挂了杀虫灯，虫害靠天敌和性诱剂压着，没打过高毒药。", env: "气温 22℃ · 光照 6.8h/日" },
      { stage: "成熟采收", time: "2026-07-16 06:30", location: `${origin} 采收区`, operator: "采收组 王班长", note: "赶清晨采收，太阳出来前装车。人工初选一遍，碰伤、病果挑出去。", env: "气温 26℃ · 湿度 72%" },
      { stage: "质检检测", time: "2026-07-16 14:00", location: "第三方检测中心", operator: "质检员 陈工", note: "农残、重金属、微生物三项送第三方检测，全部合格，报告可查。", env: "实验室恒温 20℃" },
      { stage: "加工包装", time: "2026-07-18 09:30", location: `${pack} 加工车间`, operator: "生产线 01", note: "流水线清选分级，关键环节人工复检。包装时逐件喷码，一物一码。", env: "车间 18℃ · 洁净度 10 万级" },
      { stage: "冷链物流", time: "2026-07-19 20:00", location: "冷链物流中心", operator: "物流 冷链车 003", note: "恒温冷链运输，车上带温度记录仪，每 5 分钟记一次，GPS 全程定位。", env: "车厢 4℃ · 湿度 88%" },
      { stage: "上架销售", time: "预计 2026-07-21", location: "全国授权门店", operator: "经销商", note: "到店上架，扫码能看从种到卖的全过程。", env: "" },
    ],
    /* ---------- 养殖类（禽蛋 / 肉类） ---------- */
    breed: [
      { stage: "幼畜入栏", time: "2026-03-10 09:00", location: `${origin} 养殖基地`, operator: "饲养员 赵师傅", note: "进来的幼畜都带检疫证明，进场先打基础疫苗，隔离观察一周。", env: "栏舍 18℃ · 通风良好" },
      { stage: "科学饲养", time: "2026-05-06 08:30", location: `${origin} 养殖区`, operator: "饲养员 赵师傅", note: "喂的是玉米、麸皮配的饲料，不掺促生长素。圈舍每天清，垫料勤换。", env: "饮水充足 · 饲喂记录完整" },
      { stage: "健康巡检", time: "2026-06-20 10:00", location: `${origin} 养殖区`, operator: "兽医 刘工", note: "兽医每周巡一圈，主要看采食和粪便。粪污集中发酵，还田当有机肥。", env: "氨气浓度达标" },
      { stage: "出栏收获", time: "2026-07-15 06:00", location: `${origin} 出栏区`, operator: "采收组 王班长", note: "到出栏标准才出栏，尽量早上装车，减少应激。", env: "气温 25℃" },
      { stage: "质检检疫", time: "2026-07-16 09:00", location: "官方检疫站", operator: "检疫员 陈工", note: "过检疫站，兽药残留、微生物都查过，有检疫合格证明。", env: "" },
      { stage: "加工包装", time: "2026-07-18 09:30", location: `${pack} 加工车间`, operator: "生产线 02", note: "排酸后分割，真空包装。每包喷码，对应到具体批次。", env: "车间温度 10℃" },
      { stage: "冷链销售", time: "预计 2026-07-20", location: "冷链物流中心", operator: "经销商", note: "冷链车运到门店，全程 0-4 度，扫码能查检疫记录。", env: "车厢 0-4℃" },
    ],
    /* ---------- 水产类（大闸蟹等） ---------- */
    aqua: [
      { stage: "苗种投放", time: "2026-02-20 10:00", location: `${origin} 围网养殖区`, operator: "养殖户 孙师傅", note: "蟹苗是本地培育的，放养前先测水质，达标才投苗。", env: "水温 12℃ · 溶氧充足" },
      { stage: "养殖管理", time: "2026-05-15 09:00", location: `${origin} 养殖区`, operator: "养殖户 孙师傅", note: "喂螺蛳和玉米，不喂激素。水质每周测一次，浊了就换水。", env: "pH 7.6 · 透明度 40cm" },
      { stage: "捕捞出水", time: "2026-07-16 05:30", location: `${origin} 捕捞区`, operator: "捕捞组 王班长", note: "半夜下网，早上起捕，出水后马上过磅分级。", env: "水温 22℃" },
      { stage: "质检检测", time: "2026-07-16 15:00", location: "第三方检测中心", operator: "质检员 陈工", note: "重金属、兽药残留、微生物三项合格，报告可查。", env: "" },
      { stage: "捆扎包装", time: "2026-07-17 08:00", location: `${pack} 分装车间`, operator: "分装组 06", note: "按规格捆扎，泡沫箱加冰袋，保证到手里还是活的。", env: "车间温度 8℃" },
      { stage: "冷链物流", time: "2026-07-18 20:00", location: "冷链物流中心", operator: "物流 冷链车 005", note: "低温冷链，GPS 定位，一般隔天就能到。", env: "车厢 5℃ · 充氧" },
      { stage: "上架销售", time: "预计 2026-07-19", location: "授权门店", operator: "经销商", note: "门店充氧暂养，扫码能查产地和水质记录。", env: "" },
    ],
    /* ---------- 菌菇类 ---------- */
    fungus: [
      { stage: "菌棒制作", time: "2026-04-02 09:00", location: `${origin} 制棒车间`, operator: "技术员 周工", note: "菌棒用硬木屑和麸皮，高温灭菌后才接种，杂菌控制得比较严。", env: "灭菌 121℃ · 40min" },
      { stage: "出菇管理", time: "2026-05-20 08:30", location: `${origin} 出菇棚`, operator: "菇农 吴师傅", note: "棚里控温控湿，出菇密度靠人工疏蕾控制，全程不打药。", env: "棚温 22℃ · 湿度 90%" },
      { stage: "分批采摘", time: "2026-06-28 06:30", location: `${origin} 出菇棚`, operator: "采摘组 王班长", note: "按成熟度分三批摘，赶早摘，菇型完整。", env: "棚温 20℃" },
      { stage: "烘干分级", time: "2026-06-28 15:00", location: `${pack} 烘干车间`, operator: "加工组 06", note: "低温热风烘干，不硫熏，按朵径分等级。", env: "烘干温度 45℃" },
      { stage: "质检检测", time: "2026-06-30 10:00", location: "第三方检测中心", operator: "质检员 陈工", note: "二氧化硫、农残、微生物都检了，合格。", env: "" },
      { stage: "包装仓储", time: "2026-07-02 09:00", location: `${pack} 成品库`, operator: "仓储组 08", note: "密封包装，库房恒温恒湿，喷码到批次。", env: "库温 15℃ · 湿度 60%" },
      { stage: "物流销售", time: "预计 2026-07-05", location: "授权门店", operator: "经销商", note: "物流配送，扫码能看从菌棒到成品的记录。", env: "" },
    ],
    /* ---------- 茶叶类 ---------- */
    tea: [
      { stage: "茶园管理", time: "2026-02-28 09:00", location: `${origin} 高山茶园`, operator: "茶农 郑师傅", note: "茶园施的是羊粪和菜籽饼，人工除草，不用除草剂。", env: "海拔 800m · 云雾多" },
      { stage: "鲜叶采摘", time: "2026-03-25 07:00", location: `${origin} 茶园`, operator: "采茶工 甲组", note: "明前掐一芽一叶，当天采当天做，不隔夜。", env: "晨温 12℃" },
      { stage: "匠心制茶", time: "2026-03-25 12:00", location: `${pack} 制茶车间`, operator: "制茶师 黄师傅", note: "柴火铁锅手工炒，摊青、杀青、揉捻、干燥一步不省，火候靠老师傅手摸。", env: "炒锅温度 200℃" },
      { stage: "质检检测", time: "2026-03-27 10:00", location: "第三方检测中心", operator: "质检员 陈工", note: "农残、重金属、水分三项合格，有检测报告。", env: "" },
      { stage: "分装包装", time: "2026-03-28 09:00", location: `${pack} 包装车间`, operator: "生产线 03", note: "充氮小袋分装，每罐喷码，对应山头和批次。", env: "车间温度 18℃" },
      { stage: "仓储物流", time: "2026-03-30 20:00", location: "低温冷藏库", operator: "物流 恒温车 002", note: "低温冷藏库存放，恒温车配送，保鲜。", env: "库温 0-5℃" },
      { stage: "上架销售", time: "预计 2026-04-02", location: "授权门店", operator: "经销商", note: "到店上架，扫码能看山头、工艺和检测信息。", env: "" },
    ],
    /* ---------- 蜂产品类 ---------- */
    honey: [
      { stage: "蜂场管理", time: "2026-03-10 09:00", location: `${origin} 深山蜂场`, operator: "蜂农 杨师傅", note: "蜂场在秦岭林子里，周围没有农田用药，蜜源干净。", env: "海拔 1200m · 环境清洁" },
      { stage: "流蜜期管理", time: "2026-05-05 08:00", location: `${origin} 蜂场`, operator: "蜂农 杨师傅", note: "洋槐花期前把蜂群养强，保证采到的是封盖成熟蜜。", env: "花期盛放" },
      { stage: "采蜜取蜜", time: "2026-05-25 06:00", location: `${origin} 蜂场`, operator: "蜂农 杨师傅", note: "只摇封了盖的蜜脾，生蜜熟蜜分开，不掺水。", env: "晨温适宜" },
      { stage: "过滤分装", time: "2026-05-26 09:00", location: `${pack} 分装车间`, operator: "加工组 05", note: "粗滤去杂质，不加热、不浓缩、不添加，直接灌装。", env: "车间温度 18℃" },
      { stage: "质检检测", time: "2026-05-28 10:00", location: "第三方检测中心", operator: "质检员 陈工", note: "糖分、抗生素残留都检了，合格。", env: "" },
      { stage: "包装赋码", time: "2026-05-30 09:00", location: `${pack} 包装车间`, operator: "生产线 04", note: "玻璃瓶灌装，瓶盖喷码，一罐一码。", env: "" },
      { stage: "物流销售", time: "预计 2026-06-02", location: "授权门店", operator: "经销商", note: "常温阴凉运输，避免暴晒，扫码能查蜜源。", env: "" },
    ],
    /* ---------- 坚果类 ---------- */
    nut: [
      { stage: "果园管护", time: "2026-03-18 09:00", location: `${origin} 山核桃林`, operator: "林农 钱师傅", note: "山核桃林不打除草剂，草是人工割的，害虫靠物理防治。", env: "山地 · 坡度适宜" },
      { stage: "成熟采收", time: "2026-09-10 07:00", location: `${origin} 山核桃林`, operator: "采收组 王班长", note: "白露后自然落果才捡，不提前打青。当天捡当天运下山。", env: "晴好天气" },
      { stage: "脱壳清洗", time: "2026-09-11 09:00", location: `${pack} 加工车间`, operator: "加工组 07", note: "机器脱壳，浮选去掉空壳瘪仁，再人工挑一遍。", env: "车间通风" },
      { stage: "低温烘烤", time: "2026-09-12 10:00", location: `${pack} 烘烤车间`, operator: "烘烤师 罗师傅", note: "低温慢烘，不油炸、不调味，吃的是核桃本来的香味。", env: "烘烤 130℃ · 30min" },
      { stage: "质检检测", time: "2026-09-14 10:00", location: "第三方检测中心", operator: "质检员 陈工", note: "黄曲霉毒素、酸价、过氧化值都检了，合格。", env: "" },
      { stage: "分选包装", time: "2026-09-15 09:00", location: `${pack} 包装车间`, operator: "生产线 05", note: "按大小分选，充氮包装防哈喇，喷码到批次。", env: "" },
      { stage: "物流销售", time: "预计 2026-09-18", location: "授权门店", operator: "经销商", note: "阴凉干燥运输，扫码能看采收和烘烤记录。", env: "" },
    ],
    /* ---------- 乳品类 ---------- */
    dairy: [
      { stage: "牧场养殖", time: "2026-01-05 08:00", location: `${origin} 生态牧场`, operator: "牧场主 苏师傅", note: "草场放养的荷斯坦牛，每头牛有健康耳标，防疫记录都在。", env: "草场 · 日照充足" },
      { stage: "机械挤奶", time: "2026-06-15 06:00", location: `${origin} 挤奶厅`, operator: "挤奶工 甲班", note: "管道式挤奶，挤出后两小时内降到 4 度，全程不与空气接触。", env: "奶温 4℃" },
      { stage: "原奶质检", time: "2026-06-15 07:30", location: `${origin} 牧场化验室`, operator: "化验员 冯工", note: "原奶先检蛋白质、菌落和抗生素残留，不合格不进场。", env: "" },
      { stage: "杀菌灌装", time: "2026-06-16 09:00", location: `${pack} 生产车间`, operator: "生产线 06", note: "超高温瞬时灭菌，无菌灌装，一条线下来不到一小时。", env: "灌装车间 无菌环境" },
      { stage: "成品质检", time: "2026-06-16 16:00", location: "质检中心", operator: "质检员 陈工", note: "成品再复检一次，合格才放行，留样保存半年。", env: "" },
      { stage: "冷链物流", time: "2026-06-17 20:00", location: "冷链物流中心", operator: "物流 冷链车 006", note: "2-6 度冷链运输，车上温度实时上传。", env: "车厢 4℃" },
      { stage: "上架销售", time: "预计 2026-06-18", location: "授权门店", operator: "经销商", note: "到店进冷柜，扫码能看奶源和冷链温度。", env: "" },
    ],
  };

  const stages = T[type] || T.plant;
  return stages.map((s, i) => ({
    ...s,
    status: i === stages.length - 1 ? "pending" : i === stages.length - 2 ? "current" : "done",
  }));
}

/* =========================================================
   农产品数据（14 个，覆盖 12 大品类）
   ========================================================= */
const PRODUCTS = [
  {
    id: "p01", name: "有机五常大米", category: "粮油", emoji: "🍚", color: "#f6e8d5",
    origin: "黑龙江五常", brand: "绿野香", price: "¥ 89 / 5kg",
    certs: ["有机认证", "地理标志", "绿色食品"],
    desc: "五常民乐乡的黑土地，土层厚、有机质含量高，一年只种一季稻。灌溉用山泉水，底肥是发酵好的农家肥，不用化学农药。米粒饱满、油亮，煮出来香，凉了也不回生。",
    features: ["黑土寒地", "一年一季", "有机种植", "米香浓郁"],
    traceCodes: ["NY20260001", "NY20260011"],
    journey: makeJourney("有机五常大米", "黑龙江五常", "绿野香米业", "plant")
  },
  {
    id: "p02", name: "富硒土鸡蛋", category: "禽蛋", emoji: "🥚", color: "#fdf3e0",
    origin: "湖北恩施", brand: "硒谷源", price: "¥ 45 / 30枚",
    certs: ["富硒认证", "无抗认证"],
    desc: "鸡散养在恩施富硒山区的林子里，白天啄食虫草和谷物，晚上回栏。这片土壤天然含硒，蛋黄偏红、有韧性，白水煮就很好吃。",
    features: ["山地散养", "富硒营养", "无抗生素", "蛋黄金亮"],
    traceCodes: ["NY20260002"],
    journey: makeJourney("富硒土鸡蛋", "湖北恩施", "硒谷源养殖基地", "breed")
  },
  {
    id: "p03", name: "红富士苹果", category: "水果", emoji: "🍎", color: "#fde2e2",
    origin: "山东烟台", brand: "果缘汇", price: "¥ 59 / 5kg",
    certs: ["绿色食品", "地理标志"],
    desc: "烟台栖霞的果园，靠山，昼夜温差大，苹果糖分积累足。树熟才摘，不催熟、不打蜡。果肉脆，汁水足，带一点果酸回甘。",
    features: ["脆甜多汁", "产地直发", "自然成熟", "冷链运输"],
    traceCodes: ["NY20260003"],
    journey: makeJourney("红富士苹果", "山东烟台", "果缘汇果品", "plant")
  },
  {
    id: "p04", name: "高山云雾绿茶", category: "茶饮", emoji: "🍵", color: "#e4f2e4",
    origin: "浙江安吉", brand: "云上茶业", price: "¥ 128 / 250g",
    certs: ["有机认证", "地理标志"],
    desc: "安吉海拔 800 多米的山场，常年云雾缭绕。明前采一芽一叶，请的老师傅手工炒制。茶汤清亮，豆香带甜，挺耐泡。",
    features: ["高山云雾", "明前嫩芽", "手工炒制", "清香回甘"],
    traceCodes: ["NY20260004"],
    journey: makeJourney("高山云雾绿茶", "浙江安吉", "云上茶业", "tea")
  },
  {
    id: "p05", name: "天然洋槐蜂蜜", category: "蜂产品", emoji: "🍯", color: "#fbf0d0",
    origin: "陕西秦岭", brand: "蜜之源", price: "¥ 78 / 500g",
    certs: ["有机认证", "无添加认证"],
    desc: "蜂场在秦岭深处，旁边是成片的洋槐林。等蜜自然封盖了才摇，波美度能到 42 度以上。不加热、不浓缩，就是原蜜。",
    features: ["天然成熟", "波美度高", "无添加", "花香清雅"],
    traceCodes: ["NY20260005"],
    journey: makeJourney("天然洋槐蜂蜜", "陕西秦岭", "蜜之源蜂业", "honey")
  },
  {
    id: "p06", name: "沙瓤西红柿", category: "蔬菜", emoji: "🍅", color: "#fde4e0",
    origin: "河北衡水", brand: "鲜丰园", price: "¥ 29 / 2.5kg",
    certs: ["绿色食品"],
    desc: "老品种的粉西红柿，自然授粉，熟了是沙瓤。掰开能看见籽，酸甜比例刚好。早上摘了当天发，收到直接当水果吃也行。",
    features: ["沙瓤多汁", "自然授粉", "酸甜适口", "当日采摘"],
    traceCodes: ["NY20260006"],
    journey: makeJourney("沙瓤西红柿", "河北衡水", "鲜丰园农业", "plant")
  },
  {
    id: "p07", name: "赣南脐橙", category: "水果", emoji: "🍊", color: "#fdeed3",
    origin: "江西赣州", brand: "橙意浓", price: "¥ 66 / 5kg",
    certs: ["地理标志", "绿色食品"],
    desc: "赣州丘陵的红壤橙子，日照足，果皮薄、肉细。糖酸比是调出来的口感，不是死甜，带一点果酸，回口清爽。",
    features: ["果大皮薄", "肉质细嫩", "甜酸适口", "产地直供"],
    traceCodes: ["NY20260007"],
    journey: makeJourney("赣南脐橙", "江西赣州", "橙意浓果业", "plant")
  },
  {
    id: "p08", name: "散养土猪肉", category: "肉类", emoji: "🥩", color: "#fbe0dc",
    origin: "四川眉山", brand: "山野香", price: "¥ 98 / 1kg",
    certs: ["无抗认证", "生态养殖"],
    desc: "眉山山里的黑猪，养了 300 多天，吃玉米、红薯藤和青饲料。肉紧，肥肉不腻，煮汤清甜。屠宰后直接排酸、冷链发货。",
    features: ["散养300天", "谷物喂养", "肉质紧实", "全程冷链"],
    traceCodes: ["NY20260008"],
    journey: makeJourney("散养土猪肉", "四川眉山", "山野香牧业", "breed")
  },
  {
    id: "p09", name: "阳澄湖大闸蟹", category: "水产", emoji: "🦀", color: "#fde9d8",
    origin: "江苏苏州", brand: "湖鲜记", price: "¥ 128 / 4只",
    certs: ["地理标志", "绿色食品"],
    desc: "围网养在阳澄湖里，水清，饵料是螺蛳和玉米。蟹黄饱满、膏是黏嘴的，壳青肚白。每只都过磅，按规格分装。",
    features: ["生态养殖", "青背白肚", "黄满膏肥", "产地直发"],
    traceCodes: ["NY20260009"],
    journey: makeJourney("阳澄湖大闸蟹", "江苏苏州阳澄湖", "湖鲜记水产", "aqua")
  },
  {
    id: "p10", name: "庆元有机香菇", category: "菌菇", emoji: "🍄", color: "#f0e6d2",
    origin: "浙江庆元", brand: "山珍源", price: "¥ 68 / 500g",
    certs: ["有机认证", "地理标志"],
    desc: "庆元是老香菇产区。用硬木屑做菌棒，出菇棚控温控湿，不加农药。菇肉厚，菌香足，炖汤特别出味。",
    features: ["有机栽培", "朵大肉厚", "菌香浓郁", "高蛋白低脂"],
    traceCodes: ["NY20260010"],
    journey: makeJourney("庆元有机香菇", "浙江庆元", "山珍源菌业", "fungus")
  },
  {
    id: "p11", name: "临安山核桃", category: "坚果", emoji: "🌰", color: "#eee2d0",
    origin: "浙江临安", brand: "山货集", price: "¥ 88 / 500g",
    certs: ["地理标志"],
    desc: "长在天目山的山坡上，白露过后才打下来。当天去壳、清洗，低温慢烘，不加香精。壳薄仁满，咬起来酥脆。",
    features: ["天目山产", "自然成熟", "低温烘烤", "酥脆香甜"],
    traceCodes: ["NY20260012"],
    journey: makeJourney("临安山核桃", "浙江临安", "山货集食品", "nut")
  },
  {
    id: "p12", name: "呼伦贝尔纯牛奶", category: "乳品", emoji: "🥛", color: "#e8f0fc",
    origin: "内蒙古呼伦贝尔", brand: "草原牧场", price: "¥ 79 / 250ml×12",
    certs: ["有机认证"],
    desc: "呼伦贝尔草场放养的荷斯坦牛，吃天然牧草。挤奶后两小时内降温，低温杀菌，不加任何添加。蛋白质 3.6 以上，奶香浓。",
    features: ["黄金奶源带", "高蛋白", "0添加", "冷链直达"],
    traceCodes: ["NY20260013"],
    journey: makeJourney("呼伦贝尔纯牛奶", "内蒙古呼伦贝尔", "草原牧场乳业", "dairy")
  },
  {
    id: "p13", name: "沁州黄小米", category: "杂粮", emoji: "🌾", color: "#fdf3d8",
    origin: "山西沁县", brand: "沁州坊", price: "¥ 58 / 2.5kg",
    certs: ["地理标志"],
    desc: "沁县特有的红壤地，种的是老品种谷子，产量不高但米香足。熬粥粘稠、出油，米汤能挂碗。",
    features: ["皇家贡米", "金黄圆润", "熬粥出油", "温养脾胃"],
    traceCodes: ["NY20260014"],
    journey: makeJourney("沁州黄小米", "山西沁县", "沁州坊农业", "plant")
  },
  {
    id: "p14", name: "云南高原西兰花", category: "蔬菜", emoji: "🥦", color: "#e2f2e0",
    origin: "云南昆明", brand: "云岭鲜", price: "¥ 32 / 2kg",
    certs: ["绿色食品"],
    desc: "昆明周边海拔 2000 米的高原，冷凉气候，昼夜温差大，花球长得紧实。当天采摘、冰水预冷、冷链发出，到家还带着水汽。",
    features: ["高原种植", "花球紧实", "高维C", "当日采摘"],
    traceCodes: ["NY20260015"],
    journey: makeJourney("云南高原西兰花", "云南昆明", "云岭鲜农业", "plant")
  },
];

/* =========================================================
   产品真实图片映射（本地优先，外链回退）
   每个产品对应一个数组：第一项为本地 images/products/pXX.jpg，
   其余为图库真实农作物照片；加载失败会自动尝试下一张，
   全部失败则回退到原 emoji 卡通图标。
   ========================================================= */
const PRODUCT_IMAGES = {
  p01: ["images/products/p01.jpg", "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p02: ["images/products/p02.jpg", "https://images.unsplash.com/photo-1506976785307-8732e854ad03?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p03: ["images/products/p03.jpg", "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p04: ["images/products/p04.jpg", "https://images.unsplash.com/photo-1564890369478-c89ca6d9cde9?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p05: ["images/products/p05.jpg", "https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p06: ["images/products/p06.jpg", "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p07: ["images/products/p07.jpg", "https://images.unsplash.com/photo-1547514701-42782101795e?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p08: ["images/products/p08.jpg", "https://images.unsplash.com/photo-1602470520998-f4a52199a3d6?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p09: ["images/products/p09.jpg", "https://images.unsplash.com/photo-1619566636858-adf3ef46400b?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p10: ["images/products/p10.jpg", "https://images.unsplash.com/photo-1504173010664-32509aeebb62?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p11: ["images/products/p11.jpg", "https://images.unsplash.com/photo-1599599810769-bcde5a160d32?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p12: ["images/products/p12.jpg", "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p13: ["images/products/p13.jpg", "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
  p14: ["images/products/p14.jpg", "https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=70"],
};

/* =========================================================
   新闻公告数据（12 条，聚焦农业政策与行业）
   ========================================================= */
const NEWS = [
  {
    id: "n01", category: "政策公告", date: "2026-08-20",
    title: "关于进一步加强农产品质量安全追溯体系建设的通知",
    summary: "各地加快推进重点农产品『从田头到餐桌』全程可追溯，实现来源可查、去向可追。",
    full: "通知要求，2026 年底前，绿色食品、有机农产品、地理标志农产品全面纳入国家追溯平台管理，实现生产记录电子化、质量检测数字化、物流信息可查询，切实保障人民群众『舌尖上的安全』。"
  },
  {
    id: "n02", category: "行业新闻", date: "2026-08-18",
    title: "全国绿色优质农产品展销会本月底在杭州开幕",
    summary: "将有 300 余家农业企业参展，集中展示可溯源绿色农产品。",
    full: "本届展销会以『绿色、溯源、健康』为主题，设置溯源体验区，观众可通过手机扫码实时查看参展产品的生产、加工与检测全流程信息。"
  },
  {
    id: "n03", category: "通知", date: "2026-08-15",
    title: "系统升级公告：扫码检索模块新增摄像头识别功能",
    summary: "新版支持直接调用手机/电脑摄像头扫描二维码，识别速度更快、更稳定。",
    full: "为提升用户体验，本次更新新增了基于 html5-qrcode 的摄像头扫码能力，同时优化了手动输入溯源码的容错处理，支持模糊匹配。"
  },
  {
    id: "n04", category: "政策公告", date: "2026-08-12",
    title: "农产品质量安全法实施配套办法公开征求意见",
    summary: "对农产品生产记录、追溯码赋码、上市检测等作出细化规定。",
    full: "征求意见稿明确，农产品上市前应按规定赋码，消费者扫码可查验产地、检测报告与流通信息；对未按规定建立追溯体系的生产经营主体将依法予以处罚。"
  },
  {
    id: "n05", category: "行业新闻", date: "2026-08-10",
    title: "区块链溯源技术在生鲜供应链加速落地",
    summary: "多家生鲜平台将区块链与物联网结合，实现冷链数据不可篡改。",
    full: "通过物联网传感器实时采集温湿度、位置等信息并上链存证，一旦冷链出现异常即可自动告警，消费者扫码即可查看全程真实数据，进一步提升溯源可信度。"
  },
  {
    id: "n06", category: "通知", date: "2026-08-05",
    title: "关于开展『放心消费』溯源体验月活动的公告",
    summary: "本月所有授权门店扫码溯源，均可参与抽奖活动。",
    full: "活动期间，消费者在授权门店购买贴有溯源防伪码的产品并成功扫码，即可参与积分抽奖，赢取绿色农产品礼包。"
  },
  {
    id: "n07", category: "政策公告", date: "2026-08-02",
    title: "中央一号文件连续聚焦粮食安全与种业振兴",
    summary: "文件强调稳住农业基本盘、抓好粮食生产，深入实施种业振兴行动。",
    full: "文件提出全方位夯实粮食安全根基，守牢耕地红线，加强高标准农田建设；深入实施种业振兴行动，加快培育推广高产高油大豆、短生育期油菜等优良品种，为『中国碗装中国粮』提供种源支撑。"
  },
  {
    id: "n08", category: "行业新闻", date: "2026-07-30",
    title: "智慧农业示范基地落地，物联网传感器覆盖万亩良田",
    summary: "通过墒情、虫情、苗情智能监测，实现精准灌溉与变量施肥。",
    full: "基地里装了土壤墒情、气象和虫情测报设备，配合水肥一体化和植保无人机作业。什么时候浇、浇多少、哪儿该打药，都是看着数据来。据基地负责人介绍，这样做比过去省了大约两成的水和肥料。"
  },
  {
    id: "n09", category: "通知", date: "2026-07-28",
    title: "『农事节气』科普专栏正式上线",
    summary: "农业百科板块新增二十四节气与农事指南，助力公众了解农时。",
    full: "为弘扬农耕文化、普及农业知识，本系统『农业百科』板块正式上线，收录二十四节气农事指南、绿色防控、认证科普等内容，欢迎大家查阅交流。"
  },
  {
    id: "n10", category: "行业新闻", date: "2026-07-25",
    title: "生鲜电商冷链标准化提速，断链风险大幅下降",
    summary: "行业陆续发布冷链配送标准，推广全程温度记录与实时预警。",
    full: "生鲜电商这几年铺得开，冷链配送却参差不齐。最近多地陆续出了冷链配送的团体标准，要求运输车辆装温度记录仪、数据实时上传，消费者扫包装上的码就能看到温度曲线。冷链断链的投诉明显少了。"
  },
  {
    id: "n11", category: "政策公告", date: "2026-07-20",
    title: "绿色食品标志管理办法修订，用标管理更严格",
    summary: "新规强化绿色食品标志的申请、使用与监督管理。",
    full: "修订后的管理办法进一步明确绿色食品标志的许可条件、使用规范与退出机制，对冒用、超范围用标等行为加大处罚力度，守护绿色食品的公信力。"
  },
  {
    id: "n12", category: "通知", date: "2026-08-22",
    title: "秋收秋种农事提醒：抓好『三秋』生产",
    summary: "处暑已至，提醒广大农户抢抓农时，做好秋粮后期管理与秋种准备。",
    full: "当前正值秋粮产量形成关键期，提醒各地做好水稻灌浆期水浆管理、玉米大豆后期病虫防控；同时及早谋划秋播，备足良种农资，确保『三秋』生产顺利推进。"
  },
];

/* =========================================================
   统计数据（模拟）
   ========================================================= */
/* 与后端 db.js 完全一致的每日模拟算法：
   同一天内数值稳定、跨天自动变化，保证本地（后端）与 GitHub（纯静态）
   两条渲染路径在同一天显示完全一致的统计数字。 */
function seedFromDate(d) {
  const s = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const x = Math.sin(s * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}
function simulatedDaily() {
  const now = new Date();
  const r = seedFromDate(now);
  const trend = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    trend.push(Math.round(1200 + seedFromDate(d) * 1500));
  }
  return {
    totalProducts: 120 + Math.round(r * 10),
    todayScans: 1800 + Math.round(r * 1600),
    traceBatches: 3200 + Math.round(r * 400),
    certified: 94 + Math.round(r * 5),
    baseCount: 78 + Math.round(r * 12),      // 合作生产基地
    farmerCount: 2100 + Math.round(r * 500), // 带动农户（户）
    passRate: Math.round((99.0 + r * 1.2) * 10) / 10, // 检测合格率 %
    coldChainRate: 90 + Math.round(r * 8),   // 冷链覆盖率 %
    scanTrend: trend,                        // 近 7 日
    scanSource: {
      微信扫码: 40 + Math.round(r * 8),
      支付宝扫码: 24 + Math.round(r * 8),
      摄像头扫码: 14 + Math.round(r * 6),
      手动输入: 8 + Math.round(r * 5),
    },
    certDist: {
      绿色食品: 30 + Math.round(r * 10),
      有机认证: 24 + Math.round(r * 8),
      地理标志: 16 + Math.round(r * 6),
      无抗认证: 10 + Math.round(r * 5),
      富硒认证: 6 + Math.round(r * 4),
    },
  };
}
const STATS = simulatedDaily();
/* 叠加真实产品认证分布：与后端 getCertDist() 同源（都从 PRODUCTS 统计），
   使纯静态（GitHub）与本地后端显示的「认证分布」完全一致。 */
(function () {
  PRODUCTS.forEach(function (p) {
    (p.certs || []).forEach(function (c) { STATS.certDist[c] = (STATS.certDist[c] || 0) + 1; });
  });
})();

/* =========================================================
   数据统计：基于数据库真实记录计算（后端）
   派生指标（在库产品数 / 今日扫码 / 溯源批次 / 近 7 日趋势 /
   扫码来源 / 认证分布）由后端从 SQLite 实时计算；
   管理员维护的产业事实（基地数 / 农户数 / 合格率 / 冷链率 / 覆盖率）
   存于 stats_meta 表。
   ========================================================= */
async function refreshStats() {
  try {
    const res = await fetch(API_BASE + "/stats");
    const stats = await res.json();
    if (stats && typeof stats === "object") Object.assign(STATS, stats);
  } catch (e) {
    // 后端不可用时保留当前值
  }
}

/* =========================================================
   后台数据持久化（localStorage）
   管理员修改产品/新闻/统计后，数据保存到这里；下次打开自动恢复。
   ========================================================= */
const DB_KEY = "agri_db";

function loadSavedDb() {
  try {
    const saved = JSON.parse(localStorage.getItem(DB_KEY) || "null");
    if (!saved) return;
    if (Array.isArray(saved.products)) PRODUCTS.splice(0, PRODUCTS.length, ...saved.products);
    if (Array.isArray(saved.news)) NEWS.splice(0, NEWS.length, ...saved.news);
    if (Array.isArray(saved.knowledge)) KNOWLEDGE.splice(0, KNOWLEDGE.length, ...saved.knowledge);
    if (saved.images && typeof saved.images === "object") {
      Object.keys(saved.images).forEach(k => { PRODUCT_IMAGES[k] = saved.images[k]; });
    }
  } catch (e) {}
}

function getSavedStats() {
  try {
    return JSON.parse(localStorage.getItem(DB_KEY) || "null").stats || null;
  } catch (e) {
    return null;
  }
}

async function saveDb() {
  const snapshot = { products: PRODUCTS, news: NEWS, stats: STATS, images: PRODUCT_IMAGES, knowledge: KNOWLEDGE };
  if (typeof localStorage === "undefined") return;
  // 后端可用时写入 SQLite；不可用时降级到 localStorage（兼容纯静态打开）
  try {
    await fetch(API_BASE + "/save", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...apiAuthHeaders() },
      body: JSON.stringify(snapshot),
    });
  } catch (e) {
    localStorage.setItem(DB_KEY, JSON.stringify(snapshot));
  }
}

function resetDb() {
  localStorage.removeItem(DB_KEY);
}

/* =========================================================
   农业百科（科普文章，7 大分类）
   ========================================================= */
const KNOWLEDGE = [
  {
    id: "k01", category: "农事与节气", icon: "🌿",
    title: "二十四节气，农活安排的时间表",
    summary: "节气是古人总结的农时规律，现在种地依然用得着。",
    content: "二十四节气起源于黄河流域，是古代先民依据太阳周年运动、结合农业生产实践总结出的时间知识体系，2016 年被列入联合国教科文组织人类非物质文化遗产代表作名录。\n\n- 春季节气（立春至谷雨）：万物复苏，是整地、播种、育苗的关键期，『惊蛰不耙地，好比蒸馍走了气』。\n- 夏季节气（立夏至大暑）：雨热同期，作物进入旺盛生长期，重点是水肥管理与病虫害防治。\n- 秋季节气（立秋至霜降）：收获与秋播并重，『白露早、寒露迟、秋分种麦正当时』。\n- 冬季节气（立冬至大寒）：农闲季节，重点开展积肥造肥、农田水利建设与设施保温。\n\n对现代农业生产而言，节气依然具有重要参考价值——配合气象预报与物联网监测，可实现更精准的农事安排。"
  },
  {
    id: "k02", category: "农事与节气", icon: "🌞",
    title: "处暑到了，地里这些活要跟上",
    summary: "八月下旬，暑气渐退，秋粮和秋菜都到了关键时候。",
    content: "处暑，『暑气至此而止矣』，此时南方水稻陆续进入灌浆结实期，北方玉米、大豆处于灌浆鼓粒阶段，是决定产量的关键窗口。\n\n- 水稻：保持浅水勤灌，适时晒田促根，防治稻飞虱、稻纵卷叶螟。\n- 果树：柑橘、苹果进入膨果期，注意补钾增糖，防日灼。\n- 秋菜：白露前后可陆续播种萝卜、白菜、菠菜等秋菜。\n- 养殖：昼夜温差增大，注意畜禽舍通风与早晚保温。\n\n『处暑不处暑，秋后防秋虎』，高温午后仍需防范热害，合理调度灌溉。"
  },
  {
    id: "k03", category: "种植技术", icon: "🌾",
    title: "水稻从插秧到收割，都经历什么",
    summary: "一季稻大约四五个月，每个阶段管好水肥，才有好收成。",
    content: "水稻是我国最重要的粮食作物之一，其一生大致可分为营养生长与生殖生长两个阶段。\n\n- 育秧：播种前浸种催芽，培育壮秧是丰产基础。\n- 分蘖期：返青后促分蘖，肥水管理决定有效穗数。\n- 孕穗与抽穗：对水肥敏感，『水稻扬花期，最怕干热风』。\n- 灌浆成熟：光合产物向籽粒转运，田间保持干湿交替，防早衰。\n\n全程配合病虫害绿色防控与测土配方施肥，可显著提升产量与品质。"
  },
  {
    id: "k04", category: "种植技术", icon: "🍎",
    title: "果园管理，功夫在平时",
    summary: "剪枝、疏果、套袋、施肥，一环扣一环，好果子是管出来的。",
    content: "果品品质是『三分种、七分管』。\n\n- 冬剪整形：调整树体结构，改善通风透光，平衡营养生长与结果。\n- 疏花疏果：『疏花疏果定产量』，合理负载，保证果个均匀。\n- 套袋与转果：减少病虫害与果锈，促进着色均匀。\n- 水肥管理：按需滴灌，增施有机肥与钾肥，提升糖度。\n- 采收分级：适期采收，按糖度、果径分级，冷链贮运。\n\n一整套标准化、可记录的管理流程，正是溯源系统能够『追得清』的前提。"
  },
  {
    id: "k05", category: "绿色防控", icon: "🐞",
    title: "不打高毒农药，虫害也能治住",
    summary: "靠天敌、杀虫灯和生物农药，一样能防住病虫害。",
    content: "绿色防控是以保障农产品质量安全为目标，综合运用多种非化学防治手段的技术体系。\n\n- 农业防治：选用抗病虫品种、轮作倒茬、清洁田园、水肥调控。\n- 物理防治：杀虫灯、粘虫板、防虫网、银灰膜驱避。\n- 生物防治：释放赤眼蜂、捕食螨等天敌，使用苏云金杆菌等生物农药。\n- 理化诱控：性诱剂诱杀雄虫，干扰交配，压低虫口基数。\n\n绿色防控不仅能减少农药残留，还能降低生产成本，是『药残合格率 99%+』背后的技术支撑。"
  },
  {
    id: "k06", category: "认证科普", icon: "🏅",
    title: "有机、绿色、无公害，差别在哪",
    summary: "三种认证门槛不同，买的时候认准标志。",
    content: "我国农产品质量安全认证形成『无公害—绿色—有机』的梯次结构，要求逐级提高。\n\n- 无公害农产品：保障基本安全，允许限量使用低毒化学农药与化肥。\n- 绿色食品：突出『优质、安全、营养』，对农药、化肥使用有严格限制，分 A 级与 AA 级。\n- 有机农产品：遵循有机农业生产标准，禁止使用化学合成农药、化肥、生长调节剂与转基因技术，生产周期要求严格。\n\n此外还有地理标志产品（GI），侧重原产地保护。选购时认准专用标志并扫码验证，是辨别真伪的关键一步。"
  },
  {
    id: "k07", category: "认证科普", icon: "📍",
    title: "地理标志，一块产地的金字招牌",
    summary: "五常大米、赣南脐橙都靠它，认准产地少踩坑。",
    content: "地理标志（Geographical Indication）指产自特定地域，其质量、声誉或其他特性本质上取决于该产地的自然因素与人文因素，经审核批准以地理名称命名的产品。\n\n- 五常大米、赣南脐橙、阳澄湖大闸蟹等均是国家地理标志保护产品。\n- 地理标志既是品质背书，也是知识产权，对打击假冒、保护农户收益意义重大。\n- 本系统中标识『地理标志』的产品，均附有原产地证明与溯源信息，扫码可核验。\n\n保护地理标志，就是保护『舌尖上的乡愁』。"
  },
  {
    id: "k08", category: "营养健康", icon: "🍚",
    title: "五谷杂粮，别小看它们的营养",
    summary: "全谷物有膳食纤维和 B 族维生素，粗细搭配更健康。",
    content: "『五谷为养』，杂粮杂豆在现代膳食中价值凸显。\n\n- 膳食纤维：促进肠道蠕动，延缓血糖上升，有益肠道菌群。\n- B 族维生素：参与能量代谢，改善神经系统功能。\n- 矿物质：小米含铁，黑豆含钙，燕麦含 β-葡聚糖有助控脂。\n- 食用建议：粗细搭配，『大米 + 小米 + 杂豆』混合烹饪，营养互补。\n\n选购杂粮时，注意查看产地、收获日期与霉变情况，尽量选择可溯源的放心产品。"
  },
  {
    id: "k09", category: "营养健康", icon: "🥬",
    title: "应季果蔬怎么挑，记住三招",
    summary: "看外观、闻气味、问来源，避开催熟和用药。",
    content: "反季节蔬菜虽丰富了餐桌，但应季果蔬在风味与营养上往往更胜一筹。\n\n- 春季：菠菜、春笋、草莓，『春吃芽』。\n- 夏季：西红柿、黄瓜、西瓜，『夏吃瓜』。\n- 秋季：梨、苹果、莲藕、大闸蟹，『秋吃果』。\n- 冬季：白菜、萝卜、柑橘，『冬吃根』。\n\n挑选要点：一看外观（自然色泽、无异常斑痕）、二闻气味（无刺鼻药味）、三问来源（可溯源的更放心）。"
  },
  {
    id: "k10", category: "智慧农业", icon: "📡",
    title: "从传感器到区块链，溯源是怎么跑通的",
    summary: "种、养、运、卖全程留痕，扫码就能看见。",
    content: "智慧农业将传统『靠天吃饭』转变为『靠数据种田』。\n\n- 环境感知：温湿度、光照、土壤墒情传感器实时采集，异常自动告警。\n- 过程记录：播种、施肥、施药、采收等农事操作电子化留痕。\n- 冷链监控：运输途中温度、湿度、振动全程记录，『断链』可追溯。\n- 区块链存证：关键数据上链，不可篡改，扫码即可核验。\n\n本系统的溯源时间轴，正是上述技术在生产实践中的一种直观呈现。"
  },
  {
    id: "k11", category: "智慧农业", icon: "🚁",
    title: "无人机和遥感，把田种得更精细",
    summary: "按地块差异施肥打药，省水省肥还增产。",
    content: "精准农业（Precision Agriculture）利用空间信息技术与智能装备，实现按需投入、变量作业。\n\n- 遥感监测：通过卫星与无人机多光谱影像，快速识别作物长势、缺肥缺水与病虫害区域。\n- 变量施肥施药：根据处方图差异化管理，节肥节水可达 20%-30%。\n- 植保无人机：高效喷施，减少人药接触，作业效率是人工的数十倍。\n- 数字孪生农场：在数字世界模拟生长过程，辅助科学决策。\n\n新技术让农业更高效、更绿色，也让溯源数据更丰富、更可信。"
  },
  {
    id: "k12", category: "食品安全", icon: "🧪",
    title: "一份农残检测报告，怎么看",
    summary: "认准 GB 2763 限量标准，看懂三项指标。",
    content: "农药残留是否安全，关键看是否超过『最大残留限量（MRL）』。\n\n- 限量标准：我国执行 GB 2763《食品安全国家标准 食品中农药最大残留限量》，覆盖数百种农药。\n- 检测方法：主流为色谱-质谱联用技术（GC-MS / LC-MS/MS），灵敏度可达 ppb 级。\n- 合格判定：所有检测项均不超过 MRL 方判定为合格，任何一项超标即不合格。\n- 家庭处理：流水冲洗、浸泡、焯水均可有效降低表面农残。\n\n看到『合格』二字时，不妨再扫一下溯源码，看看检测报告原件与批次信息。"
  },
  {
    id: "k13", category: "食品安全", icon: "❄️",
    title: "冷链断一次，生鲜品质就差一截",
    summary: "不同品类有不同温度要求，全程不能断链。",
    content: "冷链物流指全程保持规定低温环境的供应链系统，对生鲜、乳品、肉类至关重要。\n\n- 温度区间：果蔬 0-10℃、肉类 -18℃、乳品 2-6℃、冰鲜水产 0-4℃。\n- 『断链』风险：装卸、中转等环节温度回升，易导致微生物增殖与品质劣变。\n- 全程追溯：车载温度记录仪、RFID 标签与云平台，让温度曲线可查、异常可追。\n- 消费提示：收到冷链商品后及时冷藏，扫码查看温度记录，异常批次可反馈。\n\n冷链 + 溯源，是守护生鲜安全的关键『组合拳』。"
  },
  {
    id: "k14", category: "农事与节气", icon: "🍂",
    title: "白露到霜降，秋收秋种接力干",
    summary: "收、种、管、贮都要赶在降温前安排妥当。",
    content: "秋季农事承前启后，一环扣一环。\n\n- 秋收：中稻、玉米、大豆陆续成熟，『九成熟十成收，十成熟一成丢』，适时抢收。\n- 秋种：冬小麦『秋分』前后播种，油菜育苗移栽，大棚育苗备冬菜。\n- 秋管：果园采后管理，施基肥、清园、防病虫，为来年丰产打基础。\n- 秋贮：粮食烘干入库，果品分级入库，防霉防鼠。\n\n做好『三秋』生产，是保障全年粮食安全与农民增收的关键一环。"
  },
];

/* =========================================================
   二十四节气（用于「今日节气」智能推荐）
   ========================================================= */
const SOLAR_TERMS = [
  { name: "小寒", month: 1,  day: 5,  date: "2026-01-05 16:23", tip: "冷在三九，注意畜禽防寒保暖，果园清园、树干涂白。" },
  { name: "大寒", month: 1,  day: 20, date: "2026-01-20 09:44", tip: "岁末严寒，积肥造肥、检修农机，为春耕做准备。" },
  { name: "立春", month: 2,  day: 4,  date: "2026-02-03 23:57", tip: "春回大地，抢抓农时整地、备种，南方可早稻育秧。" },
  { name: "雨水", month: 2,  day: 19, date: "2026-02-18 19:51", tip: "春雨贵如油，抓紧追肥、清沟排水，防湿渍害。" },
  { name: "惊蛰", month: 3,  day: 5,  date: "2026-03-05 17:59", tip: "春雷始鸣，万物复苏，加强田间管理，防治病虫害。" },
  { name: "春分", month: 3,  day: 20, date: "2026-03-20 18:45", tip: "昼夜平分，春耕春播大忙，小麦起身拔节需水肥。" },
  { name: "清明", month: 4,  day: 4,  date: "2026-04-04 22:40", tip: "清明前后，种瓜点豆；采明前茶，防倒春寒。" },
  { name: "谷雨", month: 4,  day: 20, date: "2026-04-20 05:37", tip: "雨生百谷，抓紧秧田管理、棉花播种，采雨前茶。" },
  { name: "立夏", month: 5,  day: 5,  date: "2026-05-05 15:57", tip: "夏收夏种将启，注意防强对流天气，管理早稻。" },
  { name: "小满", month: 5,  day: 21, date: "2026-05-21 04:55", tip: "小满不满，麦有一险；防干热风，防小麦倒伏。" },
  { name: "芒种", month: 6,  day: 5,  date: "2026-06-05 20:10", tip: "芒种忙种，抢收抢种，夏玉米、夏大豆及时播种。" },
  { name: "夏至", month: 6,  day: 21, date: "2026-06-21 13:24", tip: "盛夏将至，防高温热害，稻田水层管理，防中暑作业。" },
  { name: "小暑", month: 7,  day: 7,  date: "2026-07-07 06:56", tip: "入伏前后，防涝防虫，『双抢』（抢收早稻抢插晚稻）开始。" },
  { name: "大暑", month: 7,  day: 22, date: "2026-07-22 00:30", tip: "一年最热，防伏旱伏涝，果园防日灼，畜禽防暑降温。" },
  { name: "立秋", month: 8,  day: 7,  date: "2026-08-07 16:54", tip: "秋意渐起，加强秋粮田间管理，晚稻防病虫。" },
  { name: "处暑", month: 8,  day: 23, date: "2026-08-23 07:37", tip: "暑热渐消，水稻灌浆管水，秋菜陆续播种，防秋老虎。" },
  { name: "白露", month: 9,  day: 7,  date: "2026-09-07 19:41", tip: "昼夜温差大，防露水病害，中稻成熟适时抢收。" },
  { name: "秋分", month: 9,  day: 23, date: "2026-09-23 05:05", tip: "秋分种麦正当时，玉米大豆收获，秋收秋种大忙。" },
  { name: "寒露", month: 10, day: 8,  date: "2026-10-08 11:17", tip: "寒露种菜正当时，晚稻防寒露风，果园采后管理。" },
  { name: "霜降", month: 10, day: 23, date: "2026-10-23 14:30", tip: "霜降见霜，抓紧收薯、贮藏果品，防霜冻危害。" },
  { name: "立冬", month: 11, day: 7,  date: "2026-11-07 14:41", tip: "冬藏开始，麦田冬灌保苗，设施农业保温防冻。" },
  { name: "小雪", month: 11, day: 22, date: "2026-11-22 12:03", tip: "初雪将至，做好果树、蔬菜防寒，畜禽舍加固保暖。" },
  { name: "大雪", month: 12, day: 7,  date: "2026-12-07 07:25", tip: "大雪封河，开展农田水利建设、积肥，防冻害。" },
  { name: "冬至", month: 12, day: 22, date: "2026-12-22 01:32", tip: "数九寒天，加强越冬作物管理，防冻保苗。" },
];

/**
 * 根据当前时刻精确判断所在节气（以节气交节时刻为准）
 */
function getCurrentSolarTerm() {
  const now = new Date();
  let cur = SOLAR_TERMS[SOLAR_TERMS.length - 1];
  for (let i = 0; i < SOLAR_TERMS.length; i++) {
    if (now >= new Date(SOLAR_TERMS[i].date)) cur = SOLAR_TERMS[i];
  }
  return cur;
}

/** 计算某一节气对应的精确交节时间字符串（用于展示） */
function formatSolarMoment(name) {
  const t = SOLAR_TERMS.find(x => x.name === name);
  if (!t) return "";
  const d = new Date(t.date);
  const pad = n => (n < 10 ? "0" + n : "" + n);
  return `${t.month} 月 ${t.day} 日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* =========================================================
   查询工具函数
   ========================================================= */
function getProductByCode(code) {
  const c = String(code || "").trim().toUpperCase();
  return PRODUCTS.find(p => p.traceCodes.includes(c)) || null;
}

function getProductById(id) {
  return PRODUCTS.find(p => p.id === id) || null;
}

function getAllCategories() {
  return ["全部", ...new Set(PRODUCTS.map(p => p.category))];
}

function getAllDemoCodes() {
  return PRODUCTS.flatMap(p => p.traceCodes);
}

/* =========================================================
   新品辅助：品类 → 溯源流程类型 / 样式
   后台新增产品时据此自动生成可用的溯源流程与图标
   ========================================================= */
const JOURNEY_TYPE_MAP = {
  粮油: "plant", 杂粮: "plant", 蔬菜: "plant", 水果: "plant",
  禽蛋: "breed", 肉类: "breed", 水产: "aqua", 菌菇: "fungus",
  茶饮: "tea", 蜂产品: "honey", 坚果: "nut", 乳品: "dairy",
};

const CATEGORY_STYLE = {
  粮油: { emoji: "🌾", color: "#f6e8d5" },
  杂粮: { emoji: "🌾", color: "#fdf3d8" },
  蔬菜: { emoji: "🥦", color: "#e2f2e0" },
  水果: { emoji: "🍎", color: "#fde2e2" },
  禽蛋: { emoji: "🥚", color: "#fdf3e0" },
  肉类: { emoji: "🥩", color: "#fbe0dc" },
  水产: { emoji: "🦀", color: "#fde9d8" },
  菌菇: { emoji: "🍄", color: "#f0e6d2" },
  茶饮: { emoji: "🍵", color: "#e4f2e4" },
  蜂产品: { emoji: "🍯", color: "#fbf0d0" },
  坚果: { emoji: "🌰", color: "#eee2d0" },
  乳品: { emoji: "🥛", color: "#e8f0fc" },
};

/** 生成全局唯一溯源码：NY + 年份 + 4 位序号，自动避开已占用编码 */
function ensureUniqueTraceCode() {
  const year = new Date().getFullYear();
  let seq = 1;
  while (true) {
    const code = "NY" + year + String(seq).padStart(4, "0");
    if (!PRODUCTS.some(p => p.traceCodes.includes(code))) return code;
    seq++;
  }
}

/** 新增产品时生成完整可用的默认字段（溯源码 + 溯源流程 + 样式），供后台新增复用 */
function buildProductDefaults(data, traceCode) {
  const cat = data.category || "其他";
  const style = CATEGORY_STYLE[cat] || { emoji: "🥬", color: "#e8f5e9" };
  return {
    emoji: style.emoji,
    color: style.color,
    features: [],
    traceCodes: [traceCode || ensureUniqueTraceCode()],
    journey: makeJourney(data.name || "新农产品", data.origin || "产地待定", data.brand || "农品直供", JOURNEY_TYPE_MAP[cat] || "plant"),
  };
}

/* =========================================================
   扫码记录（后端 SQLite）
   每次有效扫码经 API 落库，用于"今日扫码"真实计数与个人扫码历史。
   ========================================================= */

/** 记录一次有效扫码（命中正品），并绑定到当前用户 */
async function logScan(code, name, source) {
  try {
    await fetch(API_BASE + "/scans", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...apiAuthHeaders() },
      body: JSON.stringify({ code, name, source: source || "手动输入" }),
    });
    // 乐观更新本页数字，统计页下次刷新由后端精确计算
    STATS.todayScans = (STATS.todayScans || 0) + 1;
    return true;
  } catch (e) {
    return false;
  }
}

/** 今日真实扫码次数（已由后端统计，前端无需另计） */
function getRealTodayScans() {
  return 0;
}

/** 当前用户的历史扫码（按时间倒序，最近 200 条） */
async function getMyScanHistory(username) {
  try {
    const q = username ? "?username=" + encodeURIComponent(username) : "";
    const res = await fetch(API_BASE + "/scans" + q, { headers: apiAuthHeaders() });
    const list = await res.json();
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

/** 清空扫码日志（本人记录；管理员可清空全部） */
async function clearScanLog() {
  try {
    await fetch(API_BASE + "/scans", { method: "DELETE", headers: apiAuthHeaders() });
  } catch (e) {}
}

/** 展示用"今日扫码"（后端真实计数） */
function getTodayScansDisplay() {
  return STATS.todayScans || 0;
}

/* =========================================================
   仪表盘数据：品类分布（柱状图）
   把"在库产品总数"按固定权重摊到 6 大品类，其余归入"其他"
   ========================================================= */
const DASH_CAT_WEIGHTS = {
  粮油: 0.14, 蔬菜: 0.14, 水果: 0.13, 杂粮: 0.10, 茶饮: 0.09, 禽蛋: 0.08,
};
const DASH_CAT_OTHER_WEIGHT = 0.32; // 肉类/乳品/水产/坚果/菌菇/蜂产品 合计

function getCategoryDistribution() {
  const total = STATS.totalProducts || 0;
  const arr = Object.entries(DASH_CAT_WEIGHTS).map(([cat, w]) => ({
    cat, count: Math.round(total * w),
  }));
  arr.push({ cat: "其他", count: Math.round(total * DASH_CAT_OTHER_WEIGHT) });
  // 四舍五入误差兜底：让分布总和与在库总数一致
  const sum = arr.reduce((a, b) => a + b.count, 0);
  if (sum !== total) arr[arr.length - 1].count += total - sum;
  return arr;
}

/* =========================================================
   启动初始化（浏览器环境）
   优先使用服务端注入的数据库快照（window.__BOOT__）；
   无后端（纯静态打开）时回退到 localStorage 持久化。
   ========================================================= */
if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
  if (window.__BOOT__) {
    const boot = window.__BOOT__;
    if (Array.isArray(boot.products)) PRODUCTS.splice(0, PRODUCTS.length, ...boot.products);
    if (Array.isArray(boot.news)) NEWS.splice(0, NEWS.length, ...boot.news);
    if (Array.isArray(boot.knowledge)) KNOWLEDGE.splice(0, KNOWLEDGE.length, ...boot.knowledge);
    if (boot.stats && typeof boot.stats === "object") Object.assign(STATS, boot.stats);
    if (boot.images && typeof boot.images === "object") {
      Object.keys(boot.images).forEach(k => { PRODUCT_IMAGES[k] = boot.images[k]; });
    }
  } else {
    loadSavedDb();
    const _savedStats = getSavedStats();
    if (_savedStats) Object.assign(STATS, _savedStats);
    else refreshStats();
  }
}

/* =========================================================
   Node 环境导出（服务端建库时读取种子数据）
   ========================================================= */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    PRODUCTS, PRODUCT_IMAGES, NEWS, STATS, KNOWLEDGE, SOLAR_TERMS,
    makeJourney, getCurrentSolarTerm,
  };
}
