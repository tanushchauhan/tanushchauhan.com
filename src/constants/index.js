export const navLinks = [
  { id: 1, name: "Projects", type: "finder" },
  { id: 2, name: "Papers", type: "publications" },
  { id: 3, name: "Contact", type: "contact" },
];

export const navIcons = [
  { id: 1, img: "/icons/wifi.svg" },
  { id: 2, img: "/icons/search.svg", label: "Search" },
];

/** Each wallpaper is a light and dark pair. */
export const wallpapers = [
  {
    id: "austin",
    name: "Austin",
    note: "Hill country, golden hour and after dark",
    light: "/images/wallpaper-austin.svg",
    dark: "/images/wallpaper-austin-night.svg",
  },
  {
    id: "bluebonnet",
    name: "Bluebonnet",
    note: "The same hills, in April",
    light: "/images/wallpaper-bluebonnet.svg",
    dark: "/images/wallpaper-bluebonnet-night.svg",
  },
  {
    id: "graphite",
    name: "Graphite",
    note: "No scenery, for when the windows are the subject",
    light: "/images/wallpaper-graphite.svg",
    dark: "/images/wallpaper-graphite-night.svg",
    // pale at the top, so the menu bar uses dark ink
    paleSky: true,
  },
];

/** What a visitor gets before they pick anything, per appearance. */
export const APPEARANCE_DEFAULTS = {
  light: { wallpaper: "austin", glass: "regular" },
  dark: { wallpaper: "graphite", glass: "tinted" },
};

const wallpaperById = (id) => wallpapers.find((w) => w.id === id) ?? wallpapers[0];

export const wallpaperFor = (id, dark) => {
  const paper = wallpaperById(id);
  return dark ? paper.dark : paper.light;
};

export const paleSky = (id, dark) => !dark && Boolean(wallpaperById(id).paleSky);

export const dockApps = [
  { id: "finder", name: "Projects", icon: "finder", canOpen: true },
  { id: "safari", name: "Highlights", icon: "safari", canOpen: true },
  { id: "photos", name: "Gallery", icon: "photos", canOpen: true },
  { id: "terminal", name: "Terminal", icon: "terminal", canOpen: true },
  { id: "contact", name: "Contact", icon: "contact", canOpen: true },
  { id: "guestbook", name: "Guestbook", icon: "guestbook", canOpen: true },
  { id: "trash", name: "Trash", icon: "trash", canOpen: true },
];

export const techStack = [
  {
    category: "Languages",
    items: [
      "TypeScript",
      "JavaScript",
      "Python",
      "C/C++",
      "Java",
      "Swift",
      "SQL",
      "Verilog",
    ],
  },
  {
    category: "Web",
    items: ["React", "Next.js", "Tailwind CSS", "FastAPI", "Node.js"],
  },
  {
    category: "Mobile",
    items: ["React Native", "SwiftUI", "Flutter"],
  },
  {
    category: "AI / ML",
    items: ["PyTorch", "OpenCV", "AWS Bedrock", "pgvector", "Optuna"],
  },
  {
    category: "Robotics",
    items: ["ROS2", "NVIDIA DeepStream", "Docker", "ESP32"],
  },
  {
    category: "Cloud & Data",
    items: ["Supabase (PostgreSQL)", "AWS Lambda", "Oracle Cloud", "Linux", "Git"],
  },
];

export const highlights = [
  {
    id: 1,
    tag: "Publication",
    title:
      "STARS: From Spatiotemporal Dynamics to Social Representations in Human-Robot Interaction · CoRL 2026",
    description:
      "A self-supervised graph VAE for social navigation. I built and tuned the MLP and autoencoder baselines over 260 Optuna trials. Averaged over 10 seeds, the best baseline reached 0.33 macro F1 against 0.50 for STARS.",
    image: "/images/papers/stars-corl2026.webp",
    link: "https://arxiv.org/abs/2609.40245",
    cta: "Read the paper",
  },
  {
    id: 2,
    tag: "Publication",
    title: "MemeQA: Holistic Evaluation for Meme Understanding · ACL 2025",
    description:
      "Co-authored a 9,000+ question benchmark for meme comprehension with Prof. Vincent Ng's group at UT Dallas, published at the 63rd Annual Meeting of the ACL.",
    image: "/images/papers/memeqa-acl2025.webp",
    link: "https://aclanthology.org/2025.acl-long.927/",
    cta: "Read the paper",
  },
  {
    id: 3,
    tag: "Research",
    title: "Autonomous Mobile Robotics Lab @ UT Austin",
    description:
      "Tracking people in 3D across six hardware-synchronized cameras, with Dockerized ROS2 and NVIDIA DeepStream holding 60 FPS and 22 simultaneous tracks on a single GPU.",
    image: "/images/posters/poster-robot.svg",
    link: "https://www.linkedin.com/in/tanushchauhan",
    cta: "More on LinkedIn",
  },
  {
    id: 7,
    tag: "Hackathon Win",
    title: "Four Sight · Hardware Track winner",
    description:
      "A search and rescue robot driven from a 3D-printed AR visor, with person segmentation running on the iPhone inside it and Nemotron agents that take voice commands and triage survivors. HackUTD 2026 @ UT Dallas.",
    image: "/images/projects/four-sight.webp",
    link: "https://devpost.com/software/four-sight-dbfriq",
    cta: "See it on Devpost",
  },
  {
    id: 4,
    tag: "Hackathon Win",
    title: "Crave · Best Use of Supabase & Most Startup Ready",
    description:
      "An AI dining concierge with a voice agent, group-preference reconciliation via pgvector, and receipt-OCR bill splitting. Hook 'Em Hacks 2026 @ UT Austin.",
    image: "/images/projects/crave.jpg",
    link: "https://devpost.com/software/crave-onrtlb",
    cta: "See it on Devpost",
  },
  {
    id: 5,
    tag: "Shipped",
    title: "GradeMate · 1,180+ installs on the App Store",
    description:
      "A cross-platform grade tracker and GPA predictor, live on the App Store and running on Oracle Cloud.",
    image: "/images/projects/grademate.jpg",
    link: "https://apps.apple.com/us/app/grademate-for-hac/id6705125322",
    cta: "Get it on the App Store",
  },
  {
    id: 6,
    tag: "Shipped",
    title: "Notch · a strength log on the App Store",
    description:
      "A workout log for iPhone and Apple Watch, built with SwiftUI and SwiftData. It shows last session's numbers beside every set and keeps the rest timer running in the Dynamic Island and on the wrist.",
    image: "/images/projects/notch.jpg",
    link: "https://notch.tanushchauhan.com/",
    cta: "See it at notch.tanushchauhan.com",
  },
];

export const socials = [
  {
    id: 1,
    text: "GitHub",
    icon: "/icons/github.svg",
    link: "https://github.com/tanushchauhan",
    bg: "#24292f",
  },
  {
    id: 2,
    text: "LinkedIn",
    icon: "/icons/linkedin.svg",
    link: "https://www.linkedin.com/in/tanushchauhan",
    bg: "#0a66c2",
  },
];

export const gallery = [
  {
    id: 1,
    name: "crave.jpg",
    group: "Projects",
    image: "/images/projects/crave.jpg",
  },
  {
    id: 2,
    name: "shoo.jpg",
    group: "Projects",
    image: "/images/projects/shoo.jpg",
  },
  {
    id: 3,
    name: "kindred.jpg",
    group: "Projects",
    image: "/images/projects/kindred.jpg",
  },
  {
    id: 4,
    name: "prism.jpg",
    group: "Projects",
    image: "/images/projects/prism.jpg",
  },
  {
    id: 5,
    name: "grademate.jpg",
    group: "Projects",
    image: "/images/projects/grademate.jpg",
  },
  {
    id: 13,
    name: "notch.jpg",
    group: "Projects",
    image: "/images/projects/notch.jpg",
  },
  {
    id: 14,
    name: "four-sight.jpg",
    group: "Projects",
    image: "/images/projects/four-sight.webp",
  },
  {
    id: 15,
    name: "aethren.jpg",
    group: "Projects",
    image: "/images/projects/aethren.webp",
  },
  {
    id: 6,
    name: "memeqa-acl2025.png",
    group: "Research & Awards",
    image: "/images/papers/memeqa-acl2025.webp",
  },
  {
    id: 7,
    name: "amrl-research.png",
    group: "Research & Awards",
    image: "/images/posters/poster-robot.svg",
  },
  {
    id: 8,
    name: "eye-tracker.png",
    group: "Research & Awards",
    image: "/images/posters/poster-eye.svg",
  },
  {
    id: 11,
    name: "stars-corl2026.png",
    group: "Research & Awards",
    image: "/images/papers/stars-corl2026.webp",
  },
  {
    id: 12,
    name: "gates-to-threads.png",
    group: "Projects",
    image: "/images/posters/poster-systems.svg",
  },
  // `focus: "top"` crops the thumbnail from the top instead of the centre
  {
    id: 9,
    name: "me.png",
    group: "Off the Clock",
    image: "/images/me.jpg",
    focus: "top",
  },
  {
    id: 10,
    name: "get-to-know-me.png",
    group: "Off the Clock",
    image: "/images/poster-tanush.jpg",
    focus: "top",
  },
];

const project = (id, name, windowPosition, about, links = []) => ({
  id,
  type: id,
  name,
  icon: "folder",
  kind: "folder",
  windowPosition,
  children: [
    {
      id: `${id}-about`,
      name: "about.txt",
      icon: "txt",
      kind: "file",
      fileType: "txt",
      data: about,
    },
    ...links,
  ],
});

export const locations = {
  work: {
    id: "work",
    type: "work",
    name: "Projects",
    icon: "/icons/work.svg",
    kind: "folder",
    children: [
      project(
        "four-sight",
        "Four Sight",
        "top-[6vh] right-[2vw]",
        {
          name: "Four Sight · about.txt",
          subtitle: "Rescue robot and AR visor · HackUTD 2026 Hardware Track winner",
          image: "/images/projects/four-sight.webp",
          description: [
            "Four Sight is a search robot and a 3D-printed AR visor for finding people trapped under rubble. The rescuer wears the visor and sees through the robot's camera: tilting their head aims it, and a thumb joystick on a glove drives the robot.",
            "The robot, prada, is a PiCrawler on a Raspberry Pi 5 that streams its camera at up to 120 fps. When it finds someone, the rescuer can talk to them through its speaker and microphone, and prada drops an AirTag on the spot so responders can walk straight there.",
            "The visor is an iPhone in a printed headset with biconvex lenses. A SwiftUI and Metal app shows the robot's video in stereo, masks people in it with YOLO26n-seg through Core ML, and steers by head pose from ARKit.",
            "When nobody is driving, prada explores on its own and hands control to a rescuer once it finds someone. Nemotron agents take voice commands, put critical survivors first and keep a queue of everyone found. Video, drive commands and the emergency stop stay on the local network.",
            "Won the Hardware Track at HackUTD 2026.",
            "Stack: Swift · SwiftUI · Metal · Core ML · ARKit · Python · Raspberry Pi 5 · Node.js · TypeScript · NVIDIA Nemotron · SpacetimeDB",
          ],
        },
        [
          {
            id: "four-sight-devpost",
            name: "devpost.com",
            icon: "/icons/file.svg",
            kind: "link",
            fileType: "url",
            href: "https://devpost.com/software/four-sight-dbfriq",
          },
          {
            id: "four-sight-gh",
            name: "github.com",
            icon: "/icons/github.svg",
            kind: "link",
            fileType: "url",
            href: "https://github.com/tanushchauhan/four-sight",
          },
          {
            id: "four-sight-img",
            name: "preview.jpg",
            icon: "image",
            kind: "file",
            fileType: "img",
            data: {
              name: "four sight · preview.jpg",
              imageUrl: "/images/projects/four-sight.webp",
            },
          },
          {
            id: "four-sight-navigation",
            name: "navigation.jpg",
            icon: "image",
            kind: "file",
            fileType: "img",
            data: {
              name: "four sight · navigation.jpg",
              imageUrl: "/images/projects/four-sight-navigation.webp",
            },
          },
          {
            id: "four-sight-beacon",
            name: "beacon.jpg",
            icon: "image",
            kind: "file",
            fileType: "img",
            data: {
              name: "four sight · beacon.jpg",
              imageUrl: "/images/projects/four-sight-beacon.webp",
            },
          },
        ],
      ),
      project(
        "shoo",
        "Shoo!",
        "top-[24vh] right-[2vw]",
        {
          name: "Shoo! · about.txt",
          subtitle: "Edge-AI wildlife deterrent · Texas Convergent IoT Case",
          image: "/images/projects/shoo.jpg",
          description: [
            "Shoo! is an edge-AI wildlife deterrent. Ultrasonic + GPS-triggered ESP32-CAM captures stream to an on-prem Python server running Qwen2.5-VL locally for species identification, then sync to a community mobile app via Supabase Realtime.",
            "Best Presentation, Texas Convergent IoT Case, Spring 2026.",
            "Stack: ESP32-CAM · C++ · Python · Qwen2.5-VL / Ollama · Supabase (Realtime/RLS/Storage) · React Native",
          ],
        },
        [
          {
            id: "shoo-gh",
            name: "github.com",
            icon: "/icons/github.svg",
            kind: "link",
            fileType: "url",
            href: "https://github.com/tanushchauhan/Shoo",
          },
          {
            id: "shoo-img",
            name: "preview.jpg",
            icon: "image",
            kind: "file",
            fileType: "img",
            data: {
              name: "shoo · preview.jpg",
              imageUrl: "/images/projects/shoo.jpg",
            },
          },
        ],
      ),
      project(
        "kindred",
        "Kindred",
        "top-[42vh] right-[2vw]",
        {
          name: "Kindred · about.txt",
          subtitle: "AI marketplace · Texas Convergent Health Tech Case",
          image: "/images/projects/kindred.jpg",
          description: [
            "Kindred is an AI-driven marketplace that matches trainers and nutritionists with clients. A matching pipeline uses Supabase vector search and Llama 3.1 (through NVIDIA NIM) to analyze user profiles and automate personalized matches.",
            "Best Presentation, Texas Convergent Health Tech Case, Fall 2025.",
            "Stack: Next.js 16 · React Native · Supabase · NVIDIA AI",
          ],
        },
        [
          {
            id: "kindred-gh",
            name: "github.com",
            icon: "/icons/github.svg",
            kind: "link",
            fileType: "url",
            href: "https://github.com/tanushchauhan/kindred",
          },
        ],
      ),
      project(
        "prism",
        "Prism",
        "top-[6vh] right-[10vw]",
        {
          name: "Prism · about.txt",
          subtitle: "Multi-agent product strategy platform",
          image: "/images/projects/prism.jpg",
          description: [
            "Prism is an AI-driven, multi-agent product strategy platform. FastAPI orchestrates parallel NVIDIA Nemotron LLM workflows, and React Flow + Jira/Auth0 integrations convert AI outputs into authenticated epics and tickets.",
            "Stack: React 18 · FastAPI · React Flow · NVIDIA Nemotron · Auth0 · Jira",
          ],
        },
        [
          {
            id: "prism-devpost",
            name: "devpost.com",
            icon: "/icons/file.svg",
            kind: "link",
            fileType: "url",
            href: "https://devpost.com/software/prism-l2nb54",
          },
          {
            id: "prism-gh",
            name: "github.com",
            icon: "/icons/github.svg",
            kind: "link",
            fileType: "url",
            href: "https://github.com/tanushchauhan/Prism",
          },
        ],
      ),
      project(
        "grademate",
        "GradeMate",
        "top-[24vh] right-[10vw]",
        {
          name: "GradeMate · about.txt",
          subtitle: "1,180+ installs · live on the App Store",
          image: "/images/projects/grademate.jpg",
          description: [
            "GradeMate is a cross-platform grade tracker and GPA predictor with 1,180+ installs, built for students stuck with Home Access Center.",
            "Built with Next.js and Flutter, deployed on Oracle Cloud, and shipped to the App Store.",
            "Stack: Next.js · React.js · Tailwind · Flutter · Oracle Cloud",
          ],
        },
        [
          {
            id: "grademate-gh",
            name: "github.com",
            icon: "/icons/github.svg",
            kind: "link",
            fileType: "url",
            href: "https://github.com/tanushchauhan/GradeMate",
          },
          {
            id: "grademate-app",
            name: "apps.apple.com",
            icon: "/icons/file.svg",
            kind: "link",
            fileType: "url",
            href: "https://apps.apple.com/us/app/grademate-for-hac/id6705125322",
          },
        ],
      ),
      project(
        "eye-tracker",
        "Eye Tracker",
        "top-[42vh] right-[10vw]",
        {
          name: "Eye Tracker · about.txt",
          subtitle: "3D gaze control · Best Overall, ECLAIR Robotics",
          image: "/images/posters/poster-eye.svg",
          description: [
            "A dual-camera eye tracker built in Python and OpenCV. Adaptive thresholding, contour filtering, and ellipse fitting find the pupil, vectorized down to 2.45 ms per frame on a single-eye benchmark clip.",
            "Per-eye calibration turns pupil offsets into metric gaze rays, and the two eyes are triangulated into room coordinates with a confidence score based on how close the rays come to meeting.",
            "The fused gaze yaw drives an ESP32 and PCA9685 servo controller over serial, with three-point calibration, EMA smoothing, and send-rate limiting to keep the motion steady.",
            "Best Overall Project, ECLAIR Robotics, Spring 2026.",
            "Stack: Python · OpenCV · ESP32 · PCA9685",
          ],
        },
        [
          {
            id: "eye-tracker-img",
            name: "poster.png",
            icon: "image",
            kind: "file",
            fileType: "img",
            data: {
              name: "eye tracker · poster.png",
              imageUrl: "/images/posters/poster-eye.svg",
            },
          },
        ],
      ),
      project(
        "systems",
        "Gates to Threads",
        "top-[6vh] right-[18vw]",
        {
          name: "Gates to Threads · about.txt",
          subtitle: "A processor, a compiler, and an emulator · CS 429H",
          image: "/images/posters/poster-systems.svg",
          description: [
            "Three projects for CS 429H, the honors architecture course, that go from gates up to threads.",
            "A pipelined 16-bit processor in Verilog, with forwarding and hazard detection so instructions keep issuing through dependencies.",
            "An optimizing x86-64 compiler in C++ for a statically typed subset of Python.",
            "A multithreaded AArch64 emulator using lock-free synchronization across four OS threads.",
            "Stack: Verilog · C · C++ · x86-64 and AArch64 assembly",
          ],
        },
        [
          {
            id: "systems-img",
            name: "poster.png",
            icon: "image",
            kind: "file",
            fileType: "img",
            data: {
              name: "gates to threads · poster.png",
              imageUrl: "/images/posters/poster-systems.svg",
            },
          },
        ],
      ),
      project(
        "notch",
        "Notch",
        "top-[24vh] right-[18vw]",
        {
          name: "Notch · about.txt",
          subtitle: "Strength log for iPhone and Apple Watch · live on the App Store",
          image: "/images/projects/notch.jpg",
          description: [
            "Notch is a strength log for iPhone and Apple Watch. You set up a rotation of workouts and log each set with last session's numbers and the machine setup beside it, and the trends build from there: volume, estimated one-rep maxes, personal records.",
            "The rest timer runs in a Live Activity on the lock screen and in the Dynamic Island, and on the watch, where it keeps counting with your wrist down.",
            "Everything is stored on the phone. iCloud sync and Apple Health are optional, there is no account, and the App Store listing says no data is collected.",
            "Stack: Swift · SwiftUI · SwiftData · WidgetKit · ActivityKit · HealthKit · CloudKit · watchOS",
          ],
        },
        [
          {
            id: "notch-site",
            name: "notch.tanushchauhan.com",
            icon: "/icons/file.svg",
            kind: "link",
            fileType: "url",
            href: "https://notch.tanushchauhan.com/",
          },
          {
            id: "notch-app",
            name: "apps.apple.com",
            icon: "/icons/file.svg",
            kind: "link",
            fileType: "url",
            href: "https://apps.apple.com/us/app/notch-strength-log/id6802840962",
          },
        ],
      ),
      project(
        "crave",
        "Crave",
        "top-[60vh] right-[2vw]",
        {
          name: "Crave · about.txt",
          subtitle: "AI dining concierge · Hook 'Em Hacks 2026 winner",
          image: "/images/projects/crave.jpg",
          description: [
            "Crave is an AI dining concierge. A voice agent (ElevenLabs) calls custom Supabase Edge Function tools to query the database and reconcile group food preferences using Titan embeddings + pgvector HNSW search.",
            "It also does receipt-OCR bill splitting and ships a B2B analytics chatbot for restaurants.",
            "Won Best Use of Supabase and Most Startup Ready at Hook 'Em Hacks 2026, UT Austin.",
            "Stack: React Native · Next.js 16 · AWS Bedrock · Supabase + pgvector · AWS Lambda · ElevenLabs",
          ],
        },
        [
          {
            id: "crave-gh",
            name: "devpost.com",
            icon: "/icons/file.svg",
            kind: "link",
            fileType: "url",
            href: "https://devpost.com/software/crave-onrtlb",
          },
          {
            id: "crave-img",
            name: "preview.jpg",
            icon: "image",
            kind: "file",
            fileType: "img",
            data: {
              name: "crave · preview.jpg",
              imageUrl: "/images/projects/crave.jpg",
            },
          },
        ],
      ),
      project(
        "aethren",
        "Aethren",
        "top-[60vh] right-[10vw]",
        {
          name: "Aethren · about.txt",
          subtitle: "Pixel-art spellcasting RPG played with Arduino gloves",
          image: "/images/projects/aethren.webp",
          description: [
            "Aethren is a pixel-art spellcasting game played with a glove. Each glove is an Arduino Uno R4 WiFi with a rotary dial on the wrist, buttons and a touch pad on the fingers, an accelerometer, a buzzer and a small LCD, streaming its sensors over Wi-Fi 40 times a second.",
            "Turning the dial spins a wheel of twelve Fire, Frost and Storm spells. Each one is cast as a timed ritual of button presses, swings and arm raises, and hitting every step in the sweet spot makes it stronger.",
            "MediaPipe pose tracking runs in the browser on the laptop's webcam. When an enemy winds up, you sidestep, duck or raise an arm to dodge or block it.",
            "The story runs from a rainy forest to a castle gate guarded by the Ruined Gatekeeper. Two laptops pair through a small Node hub that bridges the gloves' UDP to WebSockets, to fight him together or duel each other in real time.",
            "Stack: React 19 · TypeScript · Vite · Zustand · MediaPipe · Arduino C++ · Node.js · WebSockets · Socket.IO",
          ],
        },
        [
          {
            id: "aethren-gh",
            name: "github.com",
            icon: "/icons/github.svg",
            kind: "link",
            fileType: "url",
            href: "https://github.com/tanushchauhan/aethren",
          },
          {
            id: "aethren-devpost",
            name: "devpost.com",
            icon: "/icons/file.svg",
            kind: "link",
            fileType: "url",
            href: "https://devpost.com/software/once-upon-a-memory",
          },
          {
            id: "aethren-img",
            name: "preview.jpg",
            icon: "image",
            kind: "file",
            fileType: "img",
            data: {
              name: "aethren · preview.jpg",
              imageUrl: "/images/projects/aethren.webp",
            },
          },
          {
            id: "aethren-gloves",
            name: "gloves.jpg",
            icon: "image",
            kind: "file",
            fileType: "img",
            data: {
              name: "aethren · gloves.jpg",
              imageUrl: "/images/projects/aethren-gloves.webp",
            },
          },
          {
            id: "aethren-spell-wheel",
            name: "spell-wheel.jpg",
            icon: "image",
            kind: "file",
            fileType: "img",
            data: {
              name: "aethren · spell-wheel.jpg",
              imageUrl: "/images/projects/aethren-spell-wheel.webp",
            },
          },
        ],
      ),
    ],
  },
  publications: {
    id: "publications",
    type: "publications",
    name: "Publications",
    icon: "/icons/file.svg",
    kind: "folder",
    children: [
      {
        id: "stars",
        type: "stars",
        name: "STARS · CoRL 2026",
        icon: "folder",
        kind: "folder",
        children: [
          {
            id: "stars-corl-2026",
            name: "paper.txt",
            icon: "txt",
            kind: "file",
            fileType: "txt",
            data: {
              name: "STARS · paper.txt",
              subtitle: "Accepted at CoRL 2026",
              image: "/images/papers/stars-corl2026.webp",
              description: [
                "STARS: From Spatiotemporal Dynamics to Social Representations in Human-Robot Interaction.",
                "Tsoi, N., Munje, M. J., Oberoi, T., Maheshwari, R., Zheng, P., Chauhan, T., Stone, P., Biswas, J.",
                "Conference on Robot Learning (CoRL), 2026. arXiv:2609.40245.",
                "STARS is a self-supervised graph VAE for social navigation. I built and tuned the MLP and autoencoder baselines it was measured against, over 260 Optuna trials.",
                "Averaged over 10 seeds, the best baseline reached 0.33 macro F1, against 0.50 for STARS.",
              ],
            },
          },
          {
            id: "stars-link",
            name: "arxiv.org",
            icon: "/icons/file.svg",
            kind: "link",
            fileType: "url",
            href: "https://arxiv.org/abs/2609.40245",
          },
          {
            id: "stars-project",
            name: "larg.github.io",
            icon: "/icons/file.svg",
            kind: "link",
            fileType: "url",
            href: "https://larg.github.io/stars/",
          },
        ],
      },
      {
        id: "memeqa",
        type: "memeqa",
        name: "MemeQA · ACL 2025",
        icon: "folder",
        kind: "folder",
        children: [
          {
            id: "memeqa-acl-2025",
            name: "paper.txt",
            icon: "txt",
            kind: "file",
            fileType: "txt",
            data: {
              name: "MemeQA · paper.txt",
              subtitle: "Published at ACL 2025",
              image: "/images/papers/memeqa-acl2025.webp",
              description: [
                "MemeQA: Holistic Evaluation for Meme Understanding.",
                "Nguyen, K. P. N., Li, T., Zhou, D. L., ..., Chauhan, T., et al.",
                "Proceedings of the 63rd Annual Meeting of the Association for Computational Linguistics (ACL), 2025.",
                "A 9,000+ question multiple-choice benchmark for meme comprehension, built with Prof. Vincent Ng's group at UT Dallas. We benchmarked multimodal models against human baselines to measure the gap the dataset exists to close.",
              ],
            },
          },
          {
            id: "memeqa-link",
            name: "aclanthology.org",
            icon: "/icons/file.svg",
            kind: "link",
            fileType: "url",
            href: "https://aclanthology.org/2025.acl-long.927/",
          },
          {
            id: "memeqa-dataset",
            name: "github.com",
            icon: "/icons/github.svg",
            kind: "link",
            fileType: "url",
            href: "https://github.com/npnkhoi/memeqa",
          },
        ],
      },
    ],
  },
  about: {
    id: "about",
    type: "about",
    name: "About Me",
    icon: "/icons/user.svg",
    kind: "folder",
    children: [
      {
        id: "about-me",
        name: "about-me.txt",
        icon: "txt",
        kind: "file",
        fileType: "txt",
        data: {
          name: "about-me.txt",
          subtitle: "Hey, I am Tanush",
          image: "/images/me.jpg",
          portrait: true,
          description: [
            "I am a CS Honors + Math double major at UT Austin (Dean's Scholars), minoring in Robotics. I build things that have to work in the physical world.",
            "Right now I am an undergraduate researcher at the Autonomous Mobile Robotics Lab, tracking people in 3D across six synchronized cameras with ROS2 and NVIDIA DeepStream.",
            "On campus I build with Texas Convergent and work on Longhorn Racing, and I used to coordinate the Agentic AI DiRP.",
            "tanush@utexas.edu",
          ],
        },
      },
      {
        id: "fun-facts",
        name: "fun-facts.txt",
        icon: "txt",
        kind: "file",
        fileType: "txt",
        data: {
          name: "fun-facts.txt",
          subtitle: "Things my résumé does not say",
          description: [
            "I love exploring Austin. Most of my good ideas have come from random walks near campus with no destination in mind.",
            "I watch a lot of anime and I am always open to recommendations. All time favorites are Attack on Titan and Jujutsu Kaisen.",
            "I really like cooking. A few recipes I have iterated on for years, but most nights I am still getting my inspiration from YouTube and Instagram.",
            "I play intramural volleyball, with more enthusiasm than technique.",
          ],
        },
      },
      {
        id: "avatar-img",
        name: "me.png",
        icon: "image",
        kind: "file",
        fileType: "img",
        data: { name: "me.png", imageUrl: "/images/me.jpg" },
      },
      {
        id: "poster",
        name: "get-to-know-me.png",
        icon: "image",
        kind: "file",
        fileType: "img",
        data: {
          name: "get-to-know-me.png",
          imageUrl: "/images/poster-tanush.jpg",
        },
      },
    ],
  },
  trash: {
    id: "trash",
    type: "trash",
    name: "Trash",
    icon: "/icons/trash.svg",
    kind: "folder",
    children: [
      {
        id: "old-portfolio",
        name: "boring_portfolio_v1.txt",
        icon: "txt",
        kind: "file",
        fileType: "txt",
        data: {
          name: "boring_portfolio_v1.txt",
          subtitle: "My first one, kept as a baseline",
          description: [
            "<html>",
            "  <h1>Hi, I am Tanush.</h1>",
            '  <img src="me.jpg" align="right" />',
            "  <p>Here are my projects. Please consider me.</p>",
            "</html>",
            "It worked. Nobody stayed longer than nine seconds.",
          ],
        },
      },
      {
        id: "centering-div",
        name: "how_to_center_a_div.txt",
        icon: "txt",
        kind: "file",
        fileType: "txt",
        data: {
          name: "how_to_center_a_div.txt",
          subtitle: "Still the answer, most days",
          description: [
            "display: flex;",
            "justify-content: center;",
            "align-items: center;",
            "Every time, and I still look it up.",
          ],
        },
      },
    ],
  },
};

/* ---------------- window data, by reference ----------------
 * The store persists a node's id rather than a copy, so a reload always shows
 * the current text.
 */
/**
 * The Applications folder. It is kept out of `locations` so it stays out of the
 * Finder sidebar and Spotlight; the desktop puts it out only once signed in.
 * An `app` opens a window instead of a document, and `owner` means that window
 * is mine to read.
 */
export const applications = {
  id: "applications",
  type: "applications",
  name: "Applications",
  icon: "folder",
  kind: "folder",
  windowPosition: "top-[42vh] right-[18vw]",
  children: [
    {
      id: "app-analytics",
      name: "Analytics",
      icon: "analytics",
      kind: "app",
      app: "analytics",
      owner: true,
    },
    {
      id: "app-terminal",
      name: "Terminal",
      icon: "terminal",
      kind: "app",
      app: "terminal",
    },
    {
      id: "app-finder",
      name: "Projects",
      icon: "finder",
      kind: "app",
      location: "work",
    },
    {
      id: "app-safari",
      name: "Highlights",
      icon: "safari",
      kind: "app",
      app: "safari",
    },
    {
      id: "app-photos",
      name: "Gallery",
      icon: "photos",
      kind: "app",
      app: "photos",
    },
    {
      id: "app-contact",
      name: "Contact",
      icon: "contact",
      kind: "app",
      app: "contact",
    },
    {
      id: "app-guestbook",
      name: "Guestbook",
      icon: "guestbook",
      kind: "app",
      app: "guestbook",
    },
    {
      id: "app-about",
      name: "About This Desktop",
      icon: "settings",
      kind: "app",
      app: "about",
    },
  ],
};

const nodes = new Map(); // id -> node
const owners = new Map(); // a file's payload -> the id of the node holding it

const parents = new Map(); // id -> the folder holding it

const index = (node) => {
  nodes.set(node.id, node);
  if (node.data) owners.set(node.data, node.id);
  node.children?.forEach((child) => {
    parents.set(child.id, node);
    index(child);
  });
};

Object.values(locations).forEach(index);
index(applications);

export const parentOf = (id) => parents.get(id);

/** What to persist for a window. A gallery photo has no node, so it is kept whole. */
export const refFor = (data) => {
  if (!data) return null;
  const owner = owners.get(data);
  if (owner) return { ref: owner, part: "data" };
  if (data.id && nodes.has(data.id)) return { ref: data.id };
  return data;
};

/** Resolves a saved reference; null means the window stays shut. */
export const derefData = (saved) => {
  if (!saved?.ref) return saved ?? null;
  const node = nodes.get(saved.ref);
  if (!node) return null;
  return saved.part === "data" ? (node.data ?? null) : node;
};
