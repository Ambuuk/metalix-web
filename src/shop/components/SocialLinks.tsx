import { FacebookIcon, InstagramIcon } from '../../icons';
import { SOCIAL } from '../data/content';

const LINKS = [
  { label: 'Facebook', href: SOCIAL.facebook, Icon: FacebookIcon },
  { label: 'Instagram', href: SOCIAL.instagram, Icon: InstagramIcon },
];

/** Our profiles, as icon links for a footer (each footer styles its own wrapper). */
export default function SocialLinks() {
  return LINKS.map(({ label, href, Icon }) => (
    <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}><Icon /></a>
  ));
}
