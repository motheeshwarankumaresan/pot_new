/**
 * Single source of truth for Motheeshwaran's portfolio content and links.
 * Replace placeholder URLs in CONTENT.links and drop your media files into
 * public/assets/scene.mp4 and public/assets/poster.jpg.
 */

export type PanelTabId = 'work' | 'story' | 'game' | 'poems' | 'contact';

export interface WorkEntry {
  id: string;
  label: string;
  text: string;
  href?: string;
  linkLabel?: string;
}

export interface PoemItem {
  title: string;
  body: string;
}

export interface ToolGroup {
  area: string;
  tools: string[];
}

const PROFILE_LINKS = {
  linkedin: 'https://www.linkedin.com/in/motheeshwaran-kumaresan',
  github: 'https://github.com/motheeshwarankumaresan',
  tryhackme: 'https://tryhackme.com/p/motheeshwaranmottukumaresan',
  hackthebox:
    'https://profile.hackthebox.com/profile/019c8eb3-0e53-70a4-a18f-5cd4f659ce72?utm_medium=copy_url',
  offsec: 'https://portal.offsec.com/public-profile/32ffd03f-59d2-4889-9a03-09022722afbe',
} as const;

export const CONTENT = {
  meta: {
    ownerName: 'Motheeshwaran Kumaresan',
    shortName: 'Mothee',
    roomTitle: "Motheeshwaran | Pentester's Room",
    location: 'Tiruchengode, Tamil Nadu',
    timezone: 'Asia/Kolkata',
    loaderText: 'brewing chai ☕',
    internshipBanner: 'Open to internship for anywhere',
    heroGreeting: "Hi, I'm Mothee",
    heroRole: 'A cybersecurity student from Tamil Nadu',
    heroQuote: 'All legal, all ethical.',
    sceneAltText:
      'Nighttime lofi bedroom in Tiruchengode, Tamil Nadu. A student types on a laptop at a warm desk while a rocky hill with a lit hill temple, palm trees, moon, and stars glow outside the window.',
  },

  media: {
    primaryVideo: '/assets/scene.mp4',
    fallbackVideo: '/assets/aistudio/gemini_generated_video_92c82769_f82b66b9.mp4',
    posterImage: '/assets/poster.jpg',
    resumePdf:
      'https://drive.google.com/drive/folders/1KxRl8uXs94bweC4mVhC31bYSvolw7z7p?usp=sharing',
    ambientAudio: '/assets/aistudio/alex-morgan-classical-royal-english-music-545533_772a6454.mp3',
  },

  links: {
    email: 'motheeshwaranmottukumaresan@gmail.com',
    phone: '+91 6381628820',
    phoneHref: 'tel:+916381628820',
    linkedin: PROFILE_LINKS.linkedin,
    github: PROFILE_LINKS.github,
    tryhackme: PROFILE_LINKS.tryhackme,
    hackthebox: PROFILE_LINKS.hackthebox,
    offsec: PROFILE_LINKS.offsec,
    ctfDriveFolder:
      'https://drive.google.com/drive/folders/1tetqnWmWn8qo-wKLgaDJWRYF7J_qqOdK?usp=drive_link',
  },

  work: {
    title: 'Work',
    intro:
      "Most of my learning happens on practice platforms, in CTFs, and in real engineering teams. Here's where I am right now.",
    entries: [
      {
        id: 'tryhackme',
        label: 'Ongoing',
        text: 'TryHackMe: 14 rooms completed, 4 badges earned, Top 30% ranking.',
        href: PROFILE_LINKS.tryhackme,
        linkLabel: 'TryHackMe profile',
      },
      {
        id: 'hackthebox',
        label: 'Ongoing',
        text: 'Hack The Box: Level 10, Beginner Track, Grade 2/3.',
        href: PROFILE_LINKS.hackthebox,
        linkLabel: 'Hack The Box profile',
      },
      {
        id: 'offsec',
        label: 'Ongoing',
        text: 'OffSec PG Play: Level 3, practicing machine exploitation.',
        href: PROFILE_LINKS.offsec,
        linkLabel: 'OffSec profile',
      },
      {
        id: 'bronco-ctf',
        label: '2026',
        text: 'BroncoCTF 2026 (Santa Clara University): 26/45 challenges, 839/3,777 pts, Rank #208, with Team Tuxors.',
      },
      {
        id: 'crest-ctf',
        label: '2026',
        text: 'CREST CTF 2026: 8-hour CTF competition at Pimpri Chinchwad University.',
      },
      {
        id: 'cdac-bounty',
        label: '2026',
        text: 'CDAC 2026 Bug Bounty: 36-hour vulnerability identification event.',
      },
      {
        id: 'esperiya',
        label: 'Sep 2025 – Jan 2026',
        text: 'Esperiya Studio — Software Project Design: evaluated product architectures within a US-based team and identified design-level security flaws and misconfigurations.',
      },
      {
        id: 'infoziant',
        label: 'Jan – Jun 2025',
        text: 'Infoziant — Web Development Intern: developed responsive React.js applications, integrated RESTful APIs, and used AI-assisted development workflows.',
      },
      {
        id: 'ignite',
        label: '2024 – 2025',
        text: "Ignite '24 and '25: ran operations for our college tech events.",
      },
    ] as WorkEntry[],
    certificatesPrefix: 'My CTF certificates are ',
    certificatesLinkText: 'here',
  },

  story: {
    title: 'Story',
    photo: {
      src: '/assets/aistudio/26219ffa-1ce3-42c1-8891-5b3eb9138005_fb3902a4.jpg',
      alt: 'Illustrated portrait of Motheeshwaran in a cozy lofi workspace with laptop, black cat, and moonlit skyline',
      caption: 'Motheeshwaran Kumaresan · Tamil Nadu, India',
    },
    paragraphs: [
      'I started with web development. Building React.js apps and RESTful APIs showed me how software is put together, and then I got curious about how it breaks. That curiosity turned into offensive security.',
      "Right now I'm focused on penetration testing and practical vulnerability research across web applications, networks, infrastructure, and mobile apps through labs, CTFs, and bug bounties.",
      "For a year I've had personal mentorship under Dr. V. Iraiyanbu (Ex-IAS Officer), focusing on professional ethics, strategic thinking, discipline, and decision-making.",
      "I'm studying B.E. Computer Science and Engineering (Cybersecurity) at Sri Shanmugha College of Engineering and Technology, Tamil Nadu, India (2024 – Present).",
    ],
    stickyNote:
      'Roadmap & certification targets: CEH, eJPT, CompTIA PenTest+, eCPPT, and OSCP.',
    toolsIntro:
      "I work across Kali Linux, BlackArch Linux, and Windows — here is the full toolkit I've used across web, infrastructure, mobile, and development:",
    toolGroups: [
      {
        area: 'Web security',
        tools: [
          'Burp Suite',
          'OWASP ZAP',
          'SQLmap',
          'WPScan',
          'Nikto',
          'Dirb',
          'Gobuster',
          'Nuclei',
          'WhatWeb',
          'CeWL',
          'Crunch',
          'OWASP Top 10',
          'API Testing',
        ],
      },
      {
        area: 'Infrastructure',
        tools: [
          'Nmap',
          'Metasploit Framework',
          'Nessus',
          'Wireshark',
          'Shodan',
          'Proxychains',
          'Tor',
          'Netcat',
          'Searchsploit',
        ],
      },
      {
        area: 'Mobile security',
        tools: ['MobSF', 'JADX', 'Android APK Static & Dynamic Analysis'],
      },
      {
        area: 'Platforms & dev',
        tools: [
          'Kali Linux',
          'BlackArch Linux',
          'Windows',
          'Python',
          'JavaScript',
          'React.js',
          'REST APIs',
          'Git',
          'GitHub',
        ],
      },
    ] as ToolGroup[],
  },

  poems: {
    title: 'Beyond the terminal',
    intro:
      'I write Tamil poetry and I love decoding the lyrics of 80s and 90s Tamil songs.',
    items: [] as PoemItem[],
    emptyMessage: 'More poems soon.',
  },

  contact: {
    title: 'Say hello',
    subtitle:
      'Open to penetration testing internships, security architecture reviews, CTFs, or just swapping thoughts on 90s Tamil music.',
    showPhoneLabel: 'Show phone number',
    hidePhoneLabel: 'Hide phone number',
    topics: [
      'Internship / Role',
      'Security Assessment',
      'CTF / Collaboration',
      'Just saying hi',
    ],
  },
};
