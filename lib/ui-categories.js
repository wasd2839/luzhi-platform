import { iconGroups } from "./icon-categories.js";
// The sidebar, directory and Agent API share this ordered taxonomy.
const families = [
  {
    name: "交互", term: "Interactions", icon: "wand",
    groups: [
      {name: "微交互", term: "Microinteraction"},
      {name: "入场动效", term: "Entrance Animation"},
      {name: "拖放排序", term: "Drag and Drop"},
      {name: "手势交互", term: "Gestures"},
      {name: "图片交互", term: "Image Interaction"},
    ],
  },
  {
    name: "页面区块", term: "Sections and Blocks", icon: "layers",
    groups: [
      {name: "首屏区块", term: "Hero Section"},
      {name: "行动号召", term: "CTA Section"},
      {name: "功能介绍", term: "Feature Section"},
      {name: "价格方案", term: "Pricing Section"},
      {name: "用户评价", term: "Testimonials"},
      {name: "团队介绍", term: "Team Section"},
      {name: "页脚", term: "Footer"},
      {name: "常见问题", term: "FAQ"},
      {name: "统计区块", term: "Stats Section"},
    ],
  },
  {
    name: "背景与特效", term: "Backgrounds & Effects", icon: "palette",
    groups: [
      {name: "渐变背景", term: "Gradient Background"},
      {name: "网格背景", term: "Grid Background"},
      {name: "粒子效果", term: "Particle Effects"},
      {name: "光影效果", term: "Lighting Effects"},
      {name: "着色器", term: "Shaders"},
    ],
  },
  {
    name: "动态图标", term: "Animated Icons", icon: "grid",
    groups: iconGroups.map(({name, term}) => ({name, term})),
  },
  {
    name: "卡片组件", term: "Card Components", icon: "box",
    groups: [
      {name: "卡片", term: "Card"},
      {name: "卡片堆叠", term: "Card Stack"},
      {name: "可展开卡片", term: "Expandable Card"},
      {name: "悬停卡片", term: "Hover Card"},
      {name: "可拖动卡片", term: "Draggable Card"},
    ],
  },
  {
    name: "滚动与视差", term: "Scroll & Parallax", icon: "list",
    groups: [
      {name: "视差滚动", term: "Parallax Scroll"},
      {name: "吸顶揭示", term: "Sticky Reveal"},
      {name: "滚动动效", term: "Scroll Animation"},
    ],
  },
  {
    name: "文本组件", term: "Text Components", icon: "file",
    groups: [
      {name: "文字动效", term: "Text Animation"},
      {name: "打字机", term: "Typewriter"},
      {name: "文字翻转", term: "Text Flip"},
      {name: "文字高亮", term: "Text Highlight"},
      {name: "文字揭示", term: "Text Reveal"},
    ],
  },
  {
    name: "按钮", term: "Buttons", icon: "plus",
    groups: [
      {name: "按钮", term: "Button"},
      {name: "图标按钮", term: "Icon Button"},
      {name: "磁吸按钮", term: "Magnetic Button"},
      {name: "状态按钮", term: "Stateful Button"},
      {name: "边框动效按钮", term: "Animated Border Button"},
    ],
  },
  {
    name: "加载指示器", term: "Loaders", icon: "layers",
    groups: [
      {name: "加载动画", term: "Loading Animation"},
      {name: "分步加载", term: "Multi-step Loader"},
      {name: "骨架屏", term: "Skeleton"},
    ],
  },
  {
    name: "导航", term: "Navigation", icon: "folder",
    groups: [
      {name: "侧栏导航", term: "Sidebar"},
      {name: "顶部导航", term: "Navbar"},
      {name: "悬浮导航", term: "Floating Navbar"},
      {name: "标签页", term: "Tabs"},
      {name: "菜单", term: "Menus"},
      {name: "分页", term: "Pagination"},
      {name: "步骤导航", term: "Stepper"},
      {name: "浮动程序坞", term: "Floating Dock"},
      {name: "吸顶横幅", term: "Sticky Banner"},
    ],
  },
  {
    name: "输入与表单", term: "Inputs & Forms", icon: "list",
    groups: [
      {name: "文本输入", term: "Text Field"},
      {name: "搜索与自动补全", term: "Search & Autocomplete"},
      {name: "文件上传", term: "File Upload"},
      {name: "注册表单", term: "Signup Form"},
      {name: "下拉选择", term: "Select"},
      {name: "单选与复选", term: "Radio & Checkbox"},
      {name: "开关与切换", term: "Switch & Toggle"},
      {name: "滑动输入", term: "Range Slider"},
      {name: "评分输入", term: "Rating Input"},
    ],
  },
  {
    name: "浮层与气泡", term: "Overlays & Popovers", icon: "layers",
    groups: [
      {name: "模态对话框", term: "Modal Dialog"},
      {name: "气泡卡片", term: "Popover"},
      {name: "文字提示", term: "Tooltip"},
      {name: "链接预览", term: "Link Preview"},
      {name: "抽屉", term: "Drawer"},
      {name: "通知提示", term: "Toast"},
    ],
  },
  {
    name: "轮播与滑动", term: "Carousels & Sliders", icon: "layout",
    groups: [
      {name: "图片轮播", term: "Image Carousel"},
      {name: "卡片轮播", term: "Card Carousel"},
      {name: "内容滑动", term: "Content Slider"},
    ],
  },
  {
    name: "布局与网格", term: "Layout & Grid", icon: "grid",
    groups: [
      {name: "响应式栅格", term: "Responsive Grid"},
      {name: "便当网格", term: "Bento Grid"},
      {name: "分栏布局", term: "Split View"},
      {name: "内容容器", term: "Container"},
      {name: "列表", term: "List"},
      {name: "设备模型", term: "Device Mockup"},
    ],
  },
  {
    name: "数据与可视化", term: "Data & Visualization", icon: "chart",
    groups: [
      {name: "数据表格", term: "Data Table"},
      {name: "时间线", term: "Timeline"},
      {name: "地图", term: "Map"},
      {name: "对比视图", term: "Comparison"},
      {name: "代码块", term: "Code Block"},
      {name: "数字动效", term: "Animated Numbers"},
    ],
  },
  {
    name: "光标与指针", term: "Cursor & Pointer", icon: "search",
    groups: [
      {name: "跟随指针", term: "Following Pointer"},
      {name: "指针高亮", term: "Pointer Highlight"},
      {name: "放大镜", term: "Magnifier"},
    ],
  },
  {
    name: "三维组件", term: "3D", icon: "box",
    groups: [
      {name: "三维地球", term: "3D Globe"},
      {name: "三维标记", term: "3D Pin"},
      {name: "三维展示墙", term: "3D Marquee"},
      {name: "三维模型", term: "3D Model"},
    ],
  },
  {
    name: "免费区块", term: "Sections and Blocks Free", icon: "grid",
    groups: [
      {name: "免费功能区块", term: "Free Feature Section"},
      {name: "免费卡片区块", term: "Free Card Section"},
      {name: "免费首屏区块", term: "Free Hero Section"},
    ],
  },
  {
    name: "实验室", term: "Labs", icon: "wand",
    groups: [
      {name: "路径变形", term: "Path Morphing"},
      {name: "实验性动效", term: "Experimental Motion"},
      {name: "交互原型", term: "Interaction Prototype"},
    ],
  },
];

export function uiCategories(resources) {
  const counts = new Map();
  for (const resource of resources) {
    if (resource.section === "ui") counts.set(resource.group, (counts.get(resource.group) || 0) + 1);
  }
  const result = families.map(family => ({
    ...family,
    groups: family.groups.map(group => {
      const count = counts.get(group.name) || 0;
      counts.delete(group.name);
      return {...group, count};
    }),
  }));
  // Keep existing user-defined groups discoverable even outside the built-in taxonomy.
  if (counts.size) result.push({
    name: "自定义分类", term: "Custom", icon: "folder",
    groups: [...counts].map(([name, count]) => ({name, term: "", count})),
  });
  return result;
}
