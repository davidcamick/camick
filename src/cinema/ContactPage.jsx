import React from 'react';
import { ArrowUpRight, Mail, Phone, Instagram } from 'lucide-react';
import { CONTACT } from '../data/site';
import './contactPage.css';

const CHANNELS = [
  { label: 'Phone', value: CONTACT.phoneLabel, href: `tel:${CONTACT.phone}`, Icon: Phone },
  { label: 'Email', value: CONTACT.email, href: `mailto:${CONTACT.email}`, Icon: Mail },
  { label: 'Instagram', value: CONTACT.instagramHandle, href: CONTACT.instagram, Icon: Instagram, external: true },
];

export default function ContactPage() {
  return <main id="main-content" className="direct-contact" aria-labelledby="direct-contact-title">
    <div className="direct-contact-intro">
      <p className="original-label"><span>CAMICK</span> CONTACT</p>
      <h1 id="direct-contact-title">Get in<br />touch<span>.</span></h1>
      <p className="direct-contact-lede">Reach me directly.</p>
      <div className="direct-contact-person">
        <span className="direct-contact-portrait"><img src="/assets/other assets/hero-me.jpg" alt="" /></span>
        <div><strong>David CAMICK</strong><span>{CONTACT.base}</span></div>
      </div>
    </div>

    <ul className="contact-channels" aria-label="Contact David">
      {CHANNELS.map(({ label, value, href, Icon, external }, index) => <li key={label} style={{ '--contact-delay': `${100 + index * 70}ms` }}>
        <a className="contact-channel" href={href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}>
          <span className="contact-channel-icon"><Icon size={23} strokeWidth={1.6} aria-hidden="true" /></span>
          <span className="contact-channel-copy"><span className="contact-channel-label">{label}</span><span className="contact-channel-value">{value}</span></span>
          <ArrowUpRight className="contact-channel-arrow" size={23} strokeWidth={1.5} aria-hidden="true" />
          {external && <span className="sr-only"> (opens in a new tab)</span>}
        </a>
      </li>)}
    </ul>
  </main>;
}
