export interface DomainOption {
  value: string;
  label: string;
}

export interface DomainGroup {
  group: string;
  options: DomainOption[];
}

export const projectDomains: DomainGroup[] = [
  {
    group: "Information Technology & Software",
    options: [
      { value: "web-development", label: "Web Development" },
      { value: "mobile-applications", label: "Mobile Applications" },
      {
        value: "ai-data-science",
        label: "Artificial Intelligence & Data Science",
      },
      { value: "cybersecurity", label: "Cybersecurity" },
    ],
  },
  {
    group: "Engineering & Construction",
    options: [
      {
        value: "civil-engineering",
        label: "Civil Engineering (Buildings, Bridges, Roads)",
      },
      {
        value: "industrial-mechanical",
        label: "Industrial & Mechanical Projects",
      },
      {
        value: "architecture-urban-design",
        label: "Architecture & Urban Design",
      },
    ],
  },
  {
    group: "Energy & Environment",
    options: [
      { value: "oil-gas-petrochemical", label: "Oil, Gas & Petrochemical" },
      {
        value: "renewable-energy",
        label: "Renewable Energy (Solar, Wind, Hydro)",
      },
      {
        value: "water-resources",
        label: "Water & Natural Resources Management",
      },
      {
        value: "environmental-protection",
        label: "Environmental Protection Projects",
      },
    ],
  },
  {
    group: "Research & Development (R&D)",
    options: [
      { value: "academic-research", label: "Academic Research" },
      { value: "innovation-inventions", label: "Innovation & Inventions" },
      { value: "new-product-development", label: "New Product Development" },
    ],
  },
  {
    group: "Health & Medical",
    options: [
      { value: "pharmaceutical-projects", label: "Pharmaceutical Projects" },
      {
        value: "hospitals-medical-equipment",
        label: "Hospitals & Medical Equipment",
      },
      {
        value: "digital-health",
        label: "Digital Health (e-Health, Telemedicine)",
      },
    ],
  },
  {
    group: "Cultural, Educational & Social",
    options: [
      { value: "education-learning", label: "Education & Learning" },
      { value: "arts-cultural", label: "Arts & Cultural Projects" },
      { value: "social-charity", label: "Social & Charity Initiatives" },
    ],
  },
  {
    group: "Finance & Business",
    options: [
      { value: "banking-fintech", label: "Banking & FinTech" },
      { value: "e-commerce", label: "E-Commerce" },
      {
        value: "investment-capital-markets",
        label: "Investment & Capital Markets",
      },
    ],
  },
  {
    group: "Transportation & Logistics",
    options: [
      { value: "air-transportation", label: "Air Transportation" },
      { value: "land-transportation", label: "Land Transportation" },
      { value: "sea-transportation", label: "Sea Transportation" },
      {
        value: "supply-chain-warehousing",
        label: "Supply Chain & Warehousing",
      },
    ],
  },
  {
    group: "Communications & Media",
    options: [
      {
        value: "media-production",
        label: "Media Production (Film, Music, Content)",
      },
      { value: "marketing-advertising", label: "Marketing & Advertising" },
    ],
  },
  {
    group: "Defense & Security",
    options: [
      { value: "military-projects", label: "Military Projects" },
      { value: "national-security", label: "National Security" },
      { value: "critical-infrastructure", label: "Critical Infrastructure" },
    ],
  },
];
