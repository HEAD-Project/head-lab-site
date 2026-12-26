"use strict";

// English display text only. members.js remains the single source for records,
// dates, names and contact information. Unknown phrases stay in the original.
(() => {
  if (document.documentElement.lang !== "en") return;
  const translate = (phrases, key) => Object.hasOwn(phrases, key) ? phrases[key] : key;

  const positions = {
    "博士后": "Postdoctoral researcher",
    "博士": "PhD student",
    "硕士": "Master’s student",
    "硕转博": "PhD student (transferred from a master’s program)",
  };
  const qualifications = {
    "博士后": "Postdoc",
    "博士": "PhD",
    "硕转博": "PhD",
    "硕士": "Master’s",
  };
  const jobNames = {
    "华为": "Huawei",
    "地平线": "Horizon Robotics",
    "小米": "Xiaomi",
    "星动纪元": "RobotEra",
    "杭州智元研究院": "the Hangzhou Zhiyuan Research Institute",
    "百度": "Baidu",
    "绍兴招商服务局": "the Shaoxing Investment Promotion Service Bureau",
    "蔚来": "NIO",
    "轻舟智航": "QCraft",
    "酷睿程": "CARIZON",
  };
  const destinations = {
    "升学 · UCLA 博士": "PhD studies at UCLA",
    "升学 · 港中深博士": "PhD studies at The Chinese University of Hong Kong, Shenzhen",
    "升学 · 港科博士": "PhD studies at The Hong Kong University of Science and Technology",
    "升学 · 纽约大学博士": "PhD studies at New York University",
    "博士后 · 同济大学汽车与能源学院": "Postdoctoral research at Tongji University’s College of Automotive and Energy Engineering",
  };
  function destination(text) {
    const job = "工作 · ";
    if (text?.startsWith(job)) return "Joined " + translate(jobNames, text.slice(job.length));
    return translate(destinations, text);
  }

  const levels = { "本科": "Bachelor’s", "硕士": "Master’s", "博士": "PhD" };
  const programs = {
    "上海大学智能制造工程": "Intelligent Manufacturing Engineering, Shanghai University",
    "上海大学机械制造及其自动化": "Mechanical Manufacturing and Automation, Shanghai University",
    "上海师范大学汽车服务工程": "Automotive Service Engineering, Shanghai Normal University",
    "上海自主智能无人系统科学中心2023级直博生": "Direct entry, Shanghai Research Institute for Intelligent Autonomous Systems (2023 cohort)",
    "中南大学车辆工程": "Vehicle Engineering, Central South University",
    "吉林大学交通运输": "Transportation, Jilin University",
    "吉林大学控制理论与工程": "Control Theory and Engineering, Jilin University",
    "吉林大学汽车工程学院工业设计专业": "Industrial Design, College of Automotive Engineering, Jilin University",
    "吉林大学车辆工程": "Vehicle Engineering, Jilin University",
    "同济大学交通运输": "Transportation, Tongji University",
    "同济大学国豪书院": "Guohao Academy, Tongji University",
    "同济大学国豪书院人工智能精英班": "Honors Program in Artificial Intelligence, Guohao Academy, Tongji University",
    "同济大学控制理论与工程": "Control Theory and Engineering, Tongji University",
    "同济大学控制科学与工程": "Control Science and Engineering, Tongji University",
    "同济大学智能电动车辆": "Intelligent Electric Vehicles, Tongji University",
    "同济大学汽车与能源学院": "College of Automotive and Energy Engineering, Tongji University",
    "同济大学汽车与能源学院智能电动车辆": "Intelligent Electric Vehicles, College of Automotive and Energy Engineering, Tongji University",
    "同济大学计算机科学与技术": "Computer Science and Technology, Tongji University",
    "同济大学车辆工程": "Vehicle Engineering, Tongji University",
    "同济大学车辆工程（汽车）": "Vehicle Engineering (Automotive), Tongji University",
    "大连理工大学车辆工程": "Vehicle Engineering, Dalian University of Technology",
    "武汉理工车辆工程": "Vehicle Engineering, Wuhan University of Technology",
    "西南交通大学车辆工程": "Vehicle Engineering, Southwest Jiaotong University",
    "重庆大学车辆工程": "Vehicle Engineering, Chongqing University",
    "长春理工大学电气工程及其自动化": "Electrical Engineering and Automation, Changchun University of Science and Technology",
  };
  function education(value) {
    return value?.split("\n").map(line => {
      const key = line.replace(/^(本科|硕士|博士)：/, "").replace(/\s+/g, "");
      if (!Object.hasOwn(programs, key)) return line;
      const stage = levels[line.split("：")[0]];
      return stage ? stage + " · " + programs[key] : programs[key];
    }).join("\n");
  }

  const research = {
    "世界模型与端到端算法": "World models and end-to-end algorithms",
    "世界模型，视频生成，三维重建": "World models, video generation and 3D reconstruction",
    "个性化自动驾驶": "Personalized autonomous driving",
    "人类智能增强型自动驾驶，人类行为个性化与偏好对齐": "Autonomous driving enhanced by human intelligence, personalization based on individual behavior and alignment with human preferences",
    "场景生成": "Scenario generation",
    "多车高效知识融合方法": "Efficient knowledge fusion across vehicles",
    "安全关键场景生成与自动驾驶规划控制": "Safety-critical scenario generation, motion planning and control for autonomous driving",
    "对抗场景生成": "Adversarial scenario generation",
    "持续学习、驾驶技能": "Continual learning and driving skills",
    "智能网联汽车": "Intelligent and connected vehicles",
    "知识融合、端到端": "Knowledge fusion and end-to-end learning",
    "端到端自动驾驶": "End-to-end autonomous driving",
    "端到端自动驾驶缺陷挖掘": "Identifying weaknesses in end-to-end autonomous driving systems",
    "端到端自动驾驶，自动驾驶数据闭环": "End-to-end autonomous driving and closed-loop data pipelines",
    "自动驾驶": "Autonomous driving",
    "自动驾驶可解释性及缺陷诊断": "Explainability and fault diagnosis in autonomous driving",
    "自动驾驶场景生成": "Scenario generation for autonomous driving",
    "自动驾驶小样本持续学习": "Few-shot continual learning for autonomous driving",
    "自动驾驶持续学习与模型微调": "Continual learning and model fine-tuning for autonomous driving",
    "自动驾驶模型缺陷诊断": "Diagnosing weaknesses in autonomous driving models",
    "自动驾驶端到端与持续学习": "End-to-end autonomous driving and continual learning",
    "自动驾驶算法": "Autonomous driving algorithms",
    "自动驾驶闭环自学习": "Closed-loop self-learning for autonomous driving",
    "自动驾驶闭环进化": "Closed-loop evolution of autonomous driving systems",
    "跨智能体决策迁移": "Transfer of decision-making skills across agents",
    "车辆控制与自动驾驶，自进化世界模型": "Vehicle control, autonomous driving and self-evolving world models",
    "面向跨具身迁移的因果表征学习": "Causal representation learning for cross-embodiment transfer",
    "面向需求语义的系统模型智能生成": "Automated system model generation using semantic analysis of requirements",
    "驾驶技能驱动端到端自动驾驶": "Skill-driven end-to-end autonomous driving",
  };

  const regions = {
    "内蒙古": "Inner Mongolia", "吉林": "Jilin", "安徽": "Anhui", "山东": "Shandong",
    "山西": "Shanxi", "江苏": "Jiangsu", "江西": "Jiangxi", "河北": "Hebei",
    "河南": "Henan", "浙江": "Zhejiang", "湖北": "Hubei", "湖南": "Hunan", "贵州": "Guizhou",
  };
  const cities = {
    "包头": "Baotou", "赤峰": "Chifeng", "鄂尔多斯": "Ordos", "吉林": "Jilin City",
    "长春": "Changchun", "宣城": "Xuancheng", "淮北": "Huaibei", "德州": "Dezhou",
    "临汾": "Linfen", "太原": "Taiyuan", "南通": "Nantong", "徐州": "Xuzhou",
    "泰州": "Taizhou", "镇江": "Zhenjiang", "上饶": "Shangrao", "南昌": "Nanchang",
    "衡水": "Hengshui", "信阳": "Xinyang", "周口": "Zhoukou", "安阳": "Anyang",
    "许昌": "Xuchang", "杭州": "Hangzhou", "金华": "Jinhua", "咸宁": "Xianning",
    "孝感": "Xiaogan", "武汉": "Wuhan", "益阳": "Yiyang",
    "黔南布依族苗族自治州": "Qiannan Bouyei and Miao Autonomous Prefecture",
  };
  function hometown(value) {
    if (!value) return value;
    if (/^上海市(市辖区|上海市)$/.test(value)) return "Shanghai";
    if (value === "重庆市市辖区") return "Chongqing";
    const [region, city] = value.replace(/市$/, "").split(/省|自治区/);
    return cities[city] && regions[region] ? cities[city] + ", " + regions[region] : value;
  }

  const monthDay = new Intl.DateTimeFormat("en-GB", { month: "long", day: "numeric" });
  function birthday(text) {
    return text?.replace(/^(\d+)\s*月\s*(\d+)\s*日$/, (_, month, day) =>
      monthDay.format(new Date(2000, Number(month) - 1, Number(day))));
  }
  const hobbies = {
    "CityWalk": "City walks", "旅行": "Travel", "旅游": "Travel", "basketball": "Basketball",
    "乒乓球": "Table tennis", "围棋": "Playing Go", "吉他": "Playing guitar", "美食": "Trying new foods",
    "做手工": "Arts and crafts", "健身": "Working out", "唱歌": "Singing", "开车旅游": "Road trips",
    "摄影": "Photography", "赛车": "Motor racing", "羽毛球": "Badminton", "游泳": "Swimming",
    "电子游戏": "Video games", "体育运动": "Sports", "登山": "Hiking", "篮球": "Basketball",
    "看书": "Reading", "足球": "Football", "运动": "Sports", "追剧": "Watching TV series",
    "听音乐": "Listening to music", "阅读": "Reading", "历史": "History",
    "音乐": "Music", "游戏": "Gaming", "骑车": "Cycling",
  };

  // Match award names or complete sentences, never the person's identity.
  const awards = {
    "2021-2022 学年同济大学本科优秀学生奖学金三等奖": "Third-class Undergraduate Merit Scholarship, Tongji University (2021–22)",
    "2022-2023 学年同济大学本科优秀学生奖学金二等奖": "Second-class Undergraduate Merit Scholarship, Tongji University (2022–23)",
    "2023-2024 学年同济大学本科优秀学生奖学金一等奖（ITW 创新奖学金）": "First-class Undergraduate Merit Scholarship, Tongji University (ITW Innovation Scholarship, 2023–24)",
    "2024-2025 学年同济大学本科优秀学生奖学金三等奖": "Third-class Undergraduate Merit Scholarship, Tongji University (2024–25)",
    "2023-2024 学年同济大学本科生社会活动奖学金": "Undergraduate Scholarship for Student Activities, Tongji University (2023–24)",
    "2022-2023 学年同济大学优秀学生": "Outstanding Student, Tongji University (2022–23)",
    "2026届同济大学优秀毕业生": "Outstanding Graduate, Tongji University (2026)",
    "2026博士国家奖学金": "National Scholarship for Doctoral Students (2026)",
    "优秀学生": "Outstanding Student",
    "CVCI论文一篇": "One CVCI conference paper",
    "上海市奖学金": "Shanghai Municipal Scholarship",
    "中国科协青年科技人才培育工程博士生": "Selected for the doctoral track of the Young Talent Development Program, China Association for Science and Technology (CAST)",
    "中国汽车工程学会“汽车新青年先锋博士生”": "Recognized as an outstanding young doctoral researcher in automotive engineering by the China Society of Automotive Engineers",
    "中国科协指导遴选的“未来科学家”": "Selected for the Future Scientists program under the guidance of the China Association for Science and Technology",
    "ITW奖学金": "ITW Scholarship",
    "上汽大通奖学金": "SAIC MAXUS Scholarship",
    "苏州工业园区奖学金": "Suzhou Industrial Park Scholarship",
    "中国智能车未来挑战赛第一名": "First place, China Intelligent Vehicles Future Challenge",
    "全国大学生创新体验竞赛国家级一等奖": "First prize at the National College Student Innovation Experience Competition",
    "iCAN大学生创新创业大赛国家级一等奖": "National first prize, iCAN Student Innovation and Entrepreneurship Competition",
    "中国国际大学生创新大赛上海赛区金奖": "Gold medal, Shanghai round of the China International College Students’ Innovation Competition",
    "二等奖学金": "Second-class scholarship",
    "博士励学金": "Doctoral grant",
    "入选中国自动化学会青年人才托举工程": "Selected for the Young Talent Support Program of the Chinese Association of Automation",
    "全国大学生智能汽车竞赛全国一等奖": "National first prize, College Student Smart Car Competition",
    "同济大学本科优秀学生": "Outstanding Undergraduate, Tongji University",
    "同济大学本科校级一等奖学金": "First-class Undergraduate Scholarship, Tongji University",
    "全国大学生智能车竞赛ros讯飞组一等奖": "First prize in the ROS–iFLYTEK category, National College Student Smart Car Competition",
    "博士国家奖学金": "National Scholarship for Doctoral Students",
    "宝钢奖学金": "Baosteel Scholarship",
    "ITW创新奖学金": "ITW Innovation Scholarship",
    "追求卓越奖": "Pursuit of Excellence Award",
    "中国科协青培博士生": "Selected for the doctoral track of the Young Talent Development Program, China Association for Science and Technology (CAST)",
    "上海市优秀毕业生": "Outstanding Graduate of Shanghai",
    "上海市最美大学生": "Named one of Shanghai’s most inspiring university students",
    "优秀学生标兵": "Model Student",
    "中国国际大学生创新大赛国家金奖": "National gold medal, China International College Students’ Innovation Competition",
    "“挑战杯”大学生创业计划竞赛国家金奖": "National gold medal, Challenge Cup National College Student Entrepreneurship Competition",
    "节能减排大赛国家级一等奖": "National first prize, College Student Competition on Energy Conservation and Emissions Reduction",
    "机械创新大赛国家级一等奖": "National first prize, Mechanical Innovation Design Competition",
    "“知行杯”上海大学生社会实践大赛特等奖": "Grand prize, Zhixing Cup Shanghai Student Social Practice Competition",
    "吉林大学2022年度国家奖学金": "National Scholarship, Jilin University (2022)",
    "吉林大学2023年度国家奖学金": "National Scholarship, Jilin University (2023)",
    "吉林大学2024年度国家奖学金": "National Scholarship, Jilin University (2024)",
    "第六届中国高校智能机器人大赛国家级一等奖": "National first prize, 6th China University Intelligent Robot Competition",
    "同济大学 本科生优秀学生奖学金": "Undergraduate Merit Scholarship, Tongji University",
    "上海市 2024 X GAME 智能新能源汽车大数据竞赛 一等奖": "First prize, 2024 X-GAME Shanghai Intelligent New Energy Vehicle Big Data Competition",
    "高教杯全国大学生数学建模竞赛 三等奖": "Third prize, Higher Education Press Cup China Undergraduate Mathematical Contest in Modeling",
    "同济大学优秀学生奖学金": "Merit Scholarship, Tongji University",
    "同济大学潍柴动力奖学金": "Weichai Power Scholarship, Tongji University",
    "同济大学华特奖学金": "Huate Scholarship, Tongji University",
    "上海市数学竞赛三等奖": "Third prize, Shanghai Mathematics Competition",
    "中国大学生方程式汽车大赛一等奖": "First prize, Formula Student China",
    "同济大学优秀学生奖学金一等奖": "First-class Merit Scholarship, Tongji University",
    "同济大学博世励学金": "Bosch Study Grant, Tongji University",
    "同济大学优秀学生": "Outstanding Student, Tongji University",
    "同济大学学术先锋": "Academic Pioneer, Tongji University",
    "同济大学追求卓越奖": "Pursuit of Excellence Award, Tongji University",
    "国创赛国家银奖": "National silver medal, China International College Students’ Innovation Competition",
    "中科协青托博士生": "Selected for the doctoral track of the Young Talent Support Program, China Association for Science and Technology (CAST)",
    "国自然博士生项目": "Research grant for doctoral students, National Natural Science Foundation of China (NSFC)",
    "TIV年度最佳论文": "TIV Best Paper of the Year Award",
    "同济大学校级一等、二等、三等奖学金": "First-, second- and third-class scholarships, Tongji University",
    "同济大学校级优秀学生一等奖学金": "First-class Merit Scholarship, Tongji University",
    "同济大学汽车与能源学院博士后，入选中国汽车工程学会博士学位论文激励计划（优秀博士学位论文），第十一届中国汽车工程学会青年人才托举专项计划": "Postdoctoral researcher at Tongji University’s College of Automotive and Energy Engineering. Honors from the China Society of Automotive Engineers include recognition for an outstanding doctoral dissertation and selection for its 11th Young Talent Support Program.",
    "长期围绕自动驾驶安全自进化、边缘场景生成与数据驱动评测等方向开展研究，作为技术骨干参与多项国家重点科研项目，并主持国家自然科学基金委青年科学基金项目（C类）、中国博士后科学基金面上项目": "Research focuses on how autonomous driving systems can improve their own safety, the generation of edge cases and data-driven evaluation. Key technical contributor to several major national research projects. Principal investigator on two grants from the National Natural Science Foundation of China (Young Scientists Fund, Category C) and the China Postdoctoral Science Foundation (General Program).",
    "以第一作者身份在IEEE T-ITS、IEEE TVT、IEEE/ASME T-Mech、Research、AAP、IEEE ITSM 等高水平期刊发表多篇论文": "First-author papers have appeared in IEEE T-ITS, IEEE TVT, IEEE/ASME T-Mech, Research, AAP, IEEE ITSM and other journals.",
    "曾获2026年度“机械工业科学技术奖”技术进步二等奖，中国智能网联汽车算法挑战赛第一名，两次入选中国汽车工程学会博士生学术论坛高水平学术报告": "Second prize for technological progress at the 2026 Machinery Industry Science and Technology Awards and first place in the China Intelligent and Connected Vehicle Algorithm Challenge. Two talks received recognition for excellence at the China Society of Automotive Engineers’ doctoral forum.",
    "担任automative innovation青年编委，担任IEEE ITSC 2026 国际会议专题联合主席，参与自动驾驶安全验证、闭环评测与场景建模等专题策划与组织，并参与《车辆工程学科发展报告》编制及多项自动驾驶相关团体标准提出工作": "Early-career editorial board member of Automotive Innovation and co-chair of a special session at IEEE ITSC 2026. Helped plan and organize sessions on safety validation, closed-loop evaluation and scenario modeling for autonomous driving. Contributed to the Report on the Development of Vehicle Engineering and helped propose several association standards for autonomous driving.",
    "同济大学社会活动奖学金": "Scholarship for Student Activities, Tongji University",
    "同济大学优秀学生干部": "Outstanding Student Leader, Tongji University",
    "国家励志奖学金": "National Encouragement Scholarship",
    "同济大学校级一等奖学金": "First-class Scholarship, Tongji University",
    "英飞凌企业奖学金": "Infineon Corporate Scholarship",
    "国家奖学金": "National Scholarship",
    "X-GAME上海智能新能源汽车大数据竞赛一等奖": "First prize, X-GAME Shanghai Intelligent New Energy Vehicle Big Data Competition",
    "同济大学优秀毕业生": "Outstanding Graduate, Tongji University",
    "全国大学生智能汽车竞赛一等奖": "First prize, National College Student Smart Car Competition",
    "亚洲力学竞赛特等奖": "Grand prize, Asian Mechanics Competition",
    "全国大学生周培源竞赛一等奖": "First prize, Zhou Peiyuan Mechanics Competition for University Students",
    "全国大学生数学竞赛一等奖": "First prize, National College Student Mathematics Competition",
    "挑战杯国家金奖": "National gold medal, Challenge Cup",
    "本科期间获国家奖学金": "National Scholarship (undergraduate)",
    "比亚迪奖学金": "BYD Scholarship",
    "潍柴动力奖学金（博士）": "Weichai Power Doctoral Scholarship",
    "研究生阶段无": "No awards during graduate studies",
    "同济大学本科优秀学生奖学金一等奖连续三年": "First-class Undergraduate Merit Scholarship, Tongji University (three consecutive years)",
    "英飞凌奖学金": "Infineon Scholarship",
    "优秀学生一等奖学金": "First-class Merit Scholarship",
    "连续三年获得国家奖学金": "National Scholarship (three consecutive years)",
    "获得比亚迪奖励金": "BYD Award",
    "联合电子奖学金": "United Automotive Electronic Systems Scholarship",
    "美赛数模竞赛 F 奖": "Finalist, Mathematical Contest in Modeling (MCM)",
    "获评六学年同济大学优秀学生等多项荣誉": "Honors include six years of recognition as an Outstanding Student at Tongji University",
  };
  function achievements(text) {
    if (!text) return text;
    if (Object.hasOwn(awards, text)) return awards[text];
    return text.split(/[\n。]/).filter(Boolean).map(line => {
      if (Object.hasOwn(awards, line)) return awards[line];
      return line.split(/[、，；]/).map(entry => translate(awards, entry)).join("\n");
    }).join("\n");
  }

  // Explicitly distinguish the recorded intake year from a graduation year.
  function role(member) {
    return translate(member.status === "alumni" ? qualifications : positions, member.degree);
  }
  function cohort(member) {
    if (!member.year) return "";
    return member.degree === "博士后" ? "Joined in " + member.year : member.year + " cohort";
  }
  window.headMembersEn = {
    role, cohort, destination,
    groups: { postdoc: "Postdocs", doctor: "PhD", master: "Master’s" },
    profile(member) {
      return {
        graduationDestination: destination(member.graduationDestination),
        education: education(member.education),
        research: translate(research, member.research),
        birthday: birthday(member.birthday),
        hometown: hometown(member.hometown),
        achievements: achievements(member.achievements),
        interests: member.interests?.split(/[、，\s]+/).map(h => translate(hobbies, h)).join(", "),
      };
    },
  };
})();
