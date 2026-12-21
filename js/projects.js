/**
 * VIKRAM ADHITHAN — Verified Portfolio Content & Bespoke Visual Plates
 * Contains verified projects, skills, experience, and certifications.
 * Zero invented URLs, dates, or unsupported claims.
 */

window.PORTFOLIO_DATA = {
  projects: [
    {
      id: 'netshadow',
      index: '01',
      title: 'NETSHADOW',
      subtitle: 'Self-Healing Network Security Mesh',
      category: 'Cybersecurity',
      filterKey: 'cybersecurity',
      status: 'Live',
      statusType: 'Live',
      featured: true,
      context: 'Cybersecurity & Systems Architecture',
      summary:
        'A cybersecurity platform built around live network monitoring, threat detection, telemetry visibility, endpoint isolation, and automated response.',
      details:
        'NETSHADOW brings together network sensor analysis and modern web telemetry to detect suspicious activity across connected endpoints and coordinate timely response actions.',
      technologies: ['React', 'FastAPI', 'Python', 'Suricata', 'Zeek', 'SQLite'],
      githubUrl: 'https://github.com/VIKRAMADHITHAN1/NETSHADOW',
      liveUrl: 'https://netshadow.vercel.app/',
      availabilityNote: 'Explore the source code or visit the live deployment.',
      artwork: `
        <svg viewBox="0 0 800 500" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Abstract network security mesh topology diagram">
          <rect width="800" height="500" fill="var(--bg-soft)"/>
          <g stroke="var(--line)" stroke-width="1">
            <line x1="0" y1="100" x2="800" y2="100"/>
            <line x1="0" y1="200" x2="800" y2="200"/>
            <line x1="0" y1="300" x2="800" y2="300"/>
            <line x1="0" y1="400" x2="800" y2="400"/>
            <line x1="160" y1="0" x2="160" y2="500"/>
            <line x1="320" y1="0" x2="320" y2="500"/>
            <line x1="480" y1="0" x2="480" y2="500"/>
            <line x1="640" y1="0" x2="640" y2="500"/>
          </g>
          <circle cx="400" cy="250" r="195" stroke="var(--accent)" stroke-opacity="0.18" stroke-dasharray="5 7"/>
          <circle cx="400" cy="250" r="132" stroke="var(--accent)" stroke-opacity="0.3"/>
          <circle cx="400" cy="250" r="68" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.5"/>
          <g stroke="var(--ink)" stroke-opacity="0.35" stroke-width="1.2">
            <line x1="400" y1="250" x2="232" y2="152"/>
            <line x1="400" y1="250" x2="572" y2="136"/>
            <line x1="400" y1="250" x2="612" y2="298"/>
            <line x1="400" y1="250" x2="245" y2="368"/>
            <line x1="400" y1="250" x2="420" y2="76"/>
            <line x1="232" y1="152" x2="420" y2="76" stroke-dasharray="4 5"/>
            <line x1="420" y1="76" x2="572" y2="136" stroke-dasharray="4 5"/>
            <line x1="572" y1="136" x2="612" y2="298" stroke-dasharray="4 5"/>
            <line x1="245" y1="368" x2="612" y2="298" stroke-dasharray="4 5"/>
          </g>
          <circle cx="400" cy="250" r="14" fill="var(--accent)"/>
          <circle cx="400" cy="250" r="24" stroke="var(--accent)" stroke-opacity="0.5"/>
          <circle cx="232" cy="152" r="9" fill="var(--bg-elevated)" stroke="var(--ink)" stroke-width="2"/>
          <circle cx="572" cy="136" r="11" fill="var(--bg-elevated)" stroke="var(--accent)" stroke-width="2"/>
          <circle cx="612" cy="298" r="8" fill="var(--ink)"/>
          <circle cx="245" cy="368" r="10" fill="var(--bg-elevated)" stroke="var(--accent)" stroke-width="2"/>
          <circle cx="420" cy="76" r="7" fill="var(--accent)"/>
          <text x="48" y="458" fill="var(--ink-muted)" font-family="Manrope, sans-serif" font-size="13" letter-spacing="3">MESH TOPOLOGY · TELEMETRY · RESPONSE</text>
        </svg>
      `,
    },
    {
      id: 'websentinel',
      index: '02',
      title: 'WEBSENTINEL',
      subtitle: 'Browser Security Extension',
      category: 'Cybersecurity',
      filterKey: 'cybersecurity',
      status: 'Security Tool',
      statusType: 'complete',
      featured: false,
      context: 'Browser Extension · URL Safety',
      summary:
        'Browser security extension designed to analyse URLs and provide malicious-site detection and safer browsing protection.',
      details:
        'Built to inspect web addresses directly in the browser context, WEBSENTINEL flags suspicious links and helps users avoid potentially harmful destinations.',
      technologies: ['JavaScript', 'Browser Extension', 'URL Analysis', 'Security'],
      githubUrl: '',
      liveUrl: '',
      availabilityNote: 'No public repository or store link is currently listed.',
      artwork: `
        <svg viewBox="0 0 640 400" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Abstract browser window with URL scanning shield">
          <rect width="640" height="400" fill="var(--bg-soft)"/>
          <rect x="76" y="64" width="488" height="272" rx="10" fill="var(--bg-elevated)" stroke="var(--line-strong)" stroke-width="1.5"/>
          <line x1="76" y1="112" x2="564" y2="112" stroke="var(--line)"/>
          <circle cx="106" cy="88" r="5" fill="var(--muted-stone)" fill-opacity="0.55"/>
          <circle cx="124" cy="88" r="5" fill="var(--muted-stone)" fill-opacity="0.35"/>
          <rect x="158" y="76" width="320" height="24" rx="12" fill="var(--bg-tinted)" stroke="var(--accent-border)"/>
          <path d="M320 156L378 180V226C378 262 353 292 320 304C287 292 262 262 262 226V180L320 156Z" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
          <path d="M298 228L313 243L344 210" stroke="var(--ink-strong)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="320" cy="228" r="88" stroke="var(--accent)" stroke-opacity="0.2" stroke-dasharray="4 6"/>
          <line x1="120" y1="228" x2="210" y2="228" stroke="var(--line-strong)" stroke-dasharray="3 5"/>
          <line x1="430" y1="228" x2="520" y2="228" stroke="var(--line-strong)" stroke-dasharray="3 5"/>
        </svg>
      `,
    },
    {
      id: 'personal-portfolio',
      index: '03',
      title: 'Personal Portfolio',
      subtitle: 'Interactive Nordic Mist & Teal Experience',
      category: 'Frontend',
      filterKey: 'frontend',
      status: 'Live',
      statusType: 'complete',
      featured: false,
      context: 'Creative Web Design & WebGL',
      summary:
        'Interactive developer portfolio showcasing projects, technical skills, education, internship experience, and certifications with a custom liquid water shader.',
      details:
        'Designed around a Nordic Mist & Teal editorial identity using Instrument Serif, Manrope, and DM Sans, dual-theme transitions, and a real-time WebGL water and droplet engine.',
      technologies: ['HTML5', 'CSS3', 'JavaScript', 'WebGL', 'GSAP'],
      githubUrl: 'https://github.com/VIKRAMADHITHAN1/Personal-Portfolio',
      liveUrl: 'https://work-theta-taupe.vercel.app/',
      availabilityNote: '',
      artwork: `
        <svg viewBox="0 0 640 400" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Abstract layered water contour composition with VA monogram">
          <rect width="640" height="400" fill="var(--bg-soft)"/>
          <path d="M0 245C110 210 190 285 320 242C450 199 535 270 640 232V400H0V245Z" fill="var(--accent-soft)"/>
          <path d="M0 286C125 256 225 320 348 282C470 244 548 308 640 278V400H0V286Z" fill="var(--accent)" fill-opacity="0.16"/>
          <path d="M0 328C138 302 252 356 382 324C500 295 572 344 640 322V400H0V328Z" fill="var(--accent)" fill-opacity="0.28"/>
          <circle cx="484" cy="118" r="46" stroke="var(--accent)" stroke-opacity="0.32"/>
          <circle cx="484" cy="118" r="24" stroke="var(--accent)" stroke-opacity="0.5"/>
          <text x="64" y="206" fill="var(--ink-strong)" font-family="Instrument Serif, Georgia, serif" font-style="italic" font-size="146" opacity="0.82">VA</text>
          <text x="68" y="366" fill="var(--ink-strong)" font-family="Manrope, sans-serif" font-size="12" letter-spacing="3.5" opacity="0.72">NORDIC MIST · WEBGL · EDITORIAL</text>
        </svg>
      `,
    },
    {
      id: 'fast-food-app',
      index: '04',
      title: 'Fast-Food Application',
      subtitle: 'Quick-Service Restaurant Ordering UI',
      category: 'Frontend',
      filterKey: 'frontend',
      status: 'Internship Project',
      statusType: 'complete',
      featured: false,
      context: 'Frontend Internship · TVK Techs',
      summary:
        'React-based food ordering application inspired by major quick-service restaurant experiences, developed during my frontend internship at TVK Techs.',
      details:
        'Focused on responsive layout design, interactive menu exploration, and a clean ordering flow suitable for desktop and mobile shoppers.',
      technologies: ['React', 'JavaScript', 'HTML', 'CSS'],
      githubUrl: '',
      liveUrl: '',
      availabilityNote: 'Developed during the frontend development internship at TVK Techs.',
      artwork: `
        <svg viewBox="0 0 640 400" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Abstract food ordering card layout composition">
          <rect width="640" height="400" fill="var(--bg-soft)"/>
          <rect x="88" y="72" width="144" height="256" rx="8" fill="var(--bg-elevated)" stroke="var(--line-strong)"/>
          <rect x="248" y="54" width="144" height="256" rx="8" fill="var(--bg-elevated)" stroke="var(--accent)" stroke-width="1.5"/>
          <rect x="408" y="90" width="144" height="256" rx="8" fill="var(--bg-elevated)" stroke="var(--line-strong)"/>
          <circle cx="160" cy="146" r="42" fill="var(--bg-tinted)" stroke="var(--line)"/>
          <circle cx="320" cy="128" r="46" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.6"/>
          <circle cx="480" cy="164" r="42" fill="var(--bg-tinted)" stroke="var(--line)"/>
          <rect x="114" y="216" width="92" height="9" rx="4" fill="var(--ink)" fill-opacity="0.22"/>
          <rect x="114" y="236" width="60" height="7" rx="3.5" fill="var(--muted-stone)" fill-opacity="0.4"/>
          <rect x="274" y="200" width="92" height="9" rx="4" fill="var(--ink)" fill-opacity="0.55"/>
          <rect x="274" y="220" width="66" height="7" rx="3.5" fill="var(--muted-stone)" fill-opacity="0.45"/>
          <rect x="274" y="256" width="92" height="26" rx="13" fill="var(--accent)"/>
          <rect x="434" y="234" width="92" height="9" rx="4" fill="var(--ink)" fill-opacity="0.22"/>
          <rect x="434" y="254" width="54" height="7" rx="3.5" fill="var(--muted-stone)" fill-opacity="0.4"/>
        </svg>
      `,
    },
    {
      id: 'restaurant-website',
      index: '05',
      title: 'Restaurant Website',
      subtitle: 'Responsive Angular Web Interface',
      category: 'Frontend',
      filterKey: 'frontend',
      status: 'Completed',
      statusType: 'complete',
      featured: false,
      context: 'Web Application · Angular & TypeScript',
      summary:
        'Restaurant website built with Angular and TypeScript, featuring a clean, responsive user interface tailored across screen sizes.',
      details:
        'Structured using Angular components and typed TypeScript logic to present dining content cleanly on both desktop and mobile screens.',
      technologies: ['Angular', 'TypeScript', 'HTML', 'CSS'],
      githubUrl: '',
      liveUrl: '',
      availabilityNote: 'No public repository or live URL is currently listed.',
      artwork: `
        <svg viewBox="0 0 640 400" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Abstract architectural archway and editorial menu grid">
          <rect width="640" height="400" fill="var(--bg-soft)"/>
          <path d="M196 340V196C196 127.5 251.5 72 320 72C388.5 72 444 127.5 444 196V340" stroke="var(--accent)" stroke-width="1.8" fill="var(--bg-elevated)"/>
          <path d="M226 340V200C226 148 268 106 320 106C372 106 414 148 414 200V340" stroke="var(--line-strong)" stroke-dasharray="4 6"/>
          <line x1="120" y1="340" x2="520" y2="340" stroke="var(--ink)" stroke-opacity="0.35" stroke-width="1.5"/>
          <circle cx="320" cy="182" r="34" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.4"/>
          <line x1="274" y1="252" x2="366" y2="252" stroke="var(--ink)" stroke-opacity="0.5" stroke-width="2"/>
          <line x1="286" y1="276" x2="354" y2="276" stroke="var(--muted-stone)" stroke-width="1.5"/>
          <line x1="266" y1="300" x2="374" y2="300" stroke="var(--muted-stone)" stroke-opacity="0.6" stroke-width="1.5"/>
        </svg>
      `,
    },
    {
      id: 'task-management-app',
      index: '06',
      title: 'Task Management Application',
      subtitle: 'Full-Stack MEAN Workflow Platform',
      category: 'Full-Stack',
      filterKey: 'fullstack',
      status: 'Completed',
      statusType: 'complete',
      featured: false,
      context: 'Full-Stack · Angular, Node.js, Express & MongoDB',
      summary:
        'Task management application developed with Angular, Node.js, Express, and MongoDB to organise tasks end to end.',
      details:
        'Combines a structured Angular frontend with a Node.js and Express backend backed by MongoDB document storage for reliable task tracking.',
      technologies: ['Angular', 'Node.js', 'Express', 'MongoDB'],
      githubUrl: '',
      liveUrl: '',
      availabilityNote: 'No public repository or live URL is currently listed.',
      artwork: `
        <svg viewBox="0 0 640 400" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Abstract three-column task board composition">
          <rect width="640" height="400" fill="var(--bg-soft)"/>
          <g fill="var(--bg-elevated)" stroke="var(--line-strong)">
            <rect x="74" y="68" width="146" height="264" rx="6"/>
            <rect x="247" y="68" width="146" height="264" rx="6"/>
            <rect x="420" y="68" width="146" height="264" rx="6"/>
          </g>
          <rect x="92" y="96" width="110" height="54" rx="4" fill="var(--bg-tinted)" stroke="var(--line)"/>
          <rect x="92" y="164" width="110" height="44" rx="4" fill="var(--bg-tinted)" stroke="var(--line)"/>
          <rect x="92" y="222" width="110" height="62" rx="4" fill="var(--bg-tinted)" stroke="var(--line)"/>
          <rect x="265" y="96" width="110" height="66" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.7"/>
          <rect x="265" y="178" width="110" height="52" rx="4" fill="var(--bg-tinted)" stroke="var(--line)"/>
          <rect x="438" y="96" width="110" height="48" rx="4" fill="var(--accent)" fill-opacity="0.22" stroke="var(--accent)"/>
          <path d="M454 120L462 128L478 111" stroke="var(--ink-strong)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="438" y="158" width="110" height="48" rx="4" fill="var(--accent)" fill-opacity="0.14" stroke="var(--accent-border)"/>
          <path d="M454 182L462 190L478 173" stroke="var(--ink-strong)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `,
    },
  ],
};
