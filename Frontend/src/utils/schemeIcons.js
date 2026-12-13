import {
  GraduationCap, Heart, Home, Briefcase, Sprout,
  Users, Building2, Landmark, FileText, Shield, Zap,
} from 'lucide-react';

const TAG_ICON_MAP = [
  { match: /education|learning|scholar/i, icon: GraduationCap, color: 'bg-blue-100 text-blue-600' },
  { match: /health|wellness|medical/i, icon: Heart, color: 'bg-red-100 text-red-600' },
  { match: /housing|shelter|home/i, icon: Home, color: 'bg-green-100 text-green-600' },
  { match: /employment|skill|business|entrepreneur/i, icon: Briefcase, color: 'bg-yellow-100 text-yellow-600' },
  { match: /agriculture|rural|farm/i, icon: Sprout, color: 'bg-lime-100 text-lime-600' },
  { match: /women|child/i, icon: Users, color: 'bg-purple-100 text-purple-600' },
  { match: /banking|financial|insurance/i, icon: Building2, color: 'bg-indigo-100 text-indigo-600' },
  { match: /science|it|communication|digital/i, icon: Zap, color: 'bg-cyan-100 text-cyan-600' },
  { match: /safety|law|justice/i, icon: Shield, color: 'bg-orange-100 text-orange-600' },
  { match: /central|state|government/i, icon: Landmark, color: 'bg-primary-light text-primary' },
];

export const getSchemeIcon = (scheme) => {
  const searchText = [
    scheme?.tags?.[0],
    scheme?.level,
    scheme?.nodalMinistryName,
    scheme?.schemeName,
  ].filter(Boolean).join(' ');

  for (const { match, icon, color } of TAG_ICON_MAP) {
    if (match.test(searchText)) return { icon, color };
  }
  return { icon: FileText, color: 'bg-primary-light text-primary' };
};
