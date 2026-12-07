// Unifyscratch device icons. Robots/boards with a supplied picture use it
// (device-photos.mjs); the others keep a cartoon SVG drawn in this file (cream
// card, dark outline, flat colours, ground shadow). Everything is inline so the
// modules stay importable from Node (hardware tests) without a bundler.
/* eslint-disable max-len */
import {DEVICE_PHOTOS} from './device-photos.mjs';

const ICONS = {
    mtiny: `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
<rect width="480" height="360" fill="#B2E0F9"/><ellipse cx="240" cy="300" rx="150" ry="16" fill="#1F2937" opacity=".14"/>
<g stroke="#1F2937" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
 <ellipse cx="160" cy="262" rx="34" ry="38" fill="#374151"/>
 <ellipse cx="320" cy="262" rx="34" ry="38" fill="#374151"/>
 <path d="M130 140 Q130 80 240 80 Q350 80 350 140 V250 Q350 290 310 290 H170 Q130 290 130 250Z" fill="#F8FAFC"/>
 <path d="M150 128 Q150 100 240 100 Q330 100 330 128 V196 Q330 218 306 218 H174 Q150 218 150 196Z" fill="#1E293B"/>
 <path d="M170 86 L150 52 L196 74Z" fill="#F59E0B"/>
 <path d="M310 86 L330 52 L284 74Z" fill="#F59E0B"/>
 <rect x="208" y="236" width="64" height="30" rx="14" fill="#38BDF8"/>
</g>
<circle cx="200" cy="156" r="20" fill="#38BDF8"/><circle cx="280" cy="156" r="20" fill="#38BDF8"/>
<circle cx="206" cy="150" r="7" fill="#fff"/><circle cx="286" cy="150" r="7" fill="#fff"/>
<path d="M222 192 Q240 204 258 192" fill="none" stroke="#38BDF8" stroke-width="6" stroke-linecap="round"/>
<circle cx="160" cy="262" r="12" fill="#9CA3AF"/><circle cx="320" cy="262" r="12" fill="#9CA3AF"/>
</svg>`,
    taleBotPro: `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
<rect width="480" height="360" fill="#B2E0F9"/><ellipse cx="240" cy="300" rx="150" ry="16" fill="#1F2937" opacity=".14"/>
<g stroke="#1F2937" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
 <rect x="120" y="96" width="240" height="190" rx="46" fill="#F8FAFC"/>
 <rect x="150" y="122" width="180" height="96" rx="30" fill="#1E293B"/>
 <path d="M120 236 H360 V250 Q360 286 324 286 H156 Q120 286 120 250Z" fill="#F97316"/>
 <rect x="226" y="62" width="28" height="36" rx="8" fill="#F97316"/>
 <circle cx="240" cy="56" r="14" fill="#FACC15"/>
</g>
<ellipse cx="200" cy="168" rx="18" ry="22" fill="#FACC15"/><ellipse cx="280" cy="168" rx="18" ry="22" fill="#FACC15"/>
<circle cx="205" cy="161" r="6" fill="#fff"/><circle cx="285" cy="161" r="6" fill="#fff"/>
<circle cx="170" cy="258" r="8" fill="#fff"/><circle cx="310" cy="258" r="8" fill="#fff"/>
</svg>`,
    microshield: `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
<defs><radialGradient id="bg" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#FFF8E7"/><stop offset="1" stop-color="#FFE2B0"/></radialGradient></defs>
<rect width="320" height="240" rx="24" fill="url(#bg)"/>
<ellipse cx="160" cy="212" rx="128" ry="13" fill="#1F2937" opacity=".14"/>
<path d="M38.2 130.0 L160.0 200.0 L160.0 190.0 L38.2 120.0Z" fill="#D1D5DB" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M281.8 130.0 L160.0 200.0 L160.0 190.0 L281.8 120.0Z" fill="#D1D5DB" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M160.0 50.0 L281.8 120.0 L160.0 190.0 L38.2 120.0Z" fill="#F8FAFC" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M85.2 107.0 L104.3 118.0 L104.3 96.0 L85.2 85.0Z" fill="#236B62" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M156.5 88.0 L104.3 118.0 L104.3 96.0 L156.5 66.0Z" fill="#1F5F57" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M137.4 55.0 L156.5 66.0 L104.3 96.0 L85.2 85.0Z" fill="#2F8F83" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M175.7 91.0 L215.7 114.0 L215.7 92.0 L175.7 69.0Z" fill="#236B62" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M231.3 105.0 L215.7 114.0 L215.7 92.0 L231.3 83.0Z" fill="#1F5F57" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M191.3 60.0 L231.3 83.0 L215.7 92.0 L175.7 69.0Z" fill="#2F8F83" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M85.2 139.0 L146.1 174.0 L146.1 148.0 L85.2 113.0Z" fill="#1F2328" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M175.7 157.0 L146.1 174.0 L146.1 148.0 L175.7 131.0Z" fill="#2B2F36" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M114.8 96.0 L175.7 131.0 L146.1 148.0 L85.2 113.0Z" fill="#2B2F36" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M83.4 154.0 L161.7 199.0 L161.7 177.0 L83.4 132.0Z" fill="#111827" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M173.9 192.0 L161.7 199.0 L161.7 177.0 L173.9 170.0Z" fill="#1F2328" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M95.6 125.0 L173.9 170.0 L161.7 177.0 L83.4 132.0Z" fill="#2B2F36" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M95.6 131.0 L163.5 170.0 L163.5 106.0 L95.6 67.0Z" fill="#22262D" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><circle cx="116.0" cy="92.8" r="2.6" fill="#4B5563"/><circle cx="122.8" cy="96.7" r="2.6" fill="#EF4444"/><circle cx="129.6" cy="100.6" r="2.6" fill="#4B5563"/><circle cx="136.3" cy="104.5" r="2.6" fill="#EF4444"/><circle cx="143.1" cy="108.4" r="2.6" fill="#4B5563"/><circle cx="116.0" cy="101.1" r="2.6" fill="#EF4444"/><circle cx="122.8" cy="105.0" r="2.6" fill="#EF4444"/><circle cx="129.6" cy="108.9" r="2.6" fill="#EF4444"/><circle cx="136.3" cy="112.8" r="2.6" fill="#EF4444"/><circle cx="143.1" cy="116.7" r="2.6" fill="#EF4444"/><circle cx="116.0" cy="109.4" r="2.6" fill="#EF4444"/><circle cx="122.8" cy="113.3" r="2.6" fill="#EF4444"/><circle cx="129.6" cy="117.2" r="2.6" fill="#EF4444"/><circle cx="136.3" cy="121.1" r="2.6" fill="#EF4444"/><circle cx="143.1" cy="125.0" r="2.6" fill="#EF4444"/><circle cx="116.0" cy="117.7" r="2.6" fill="#4B5563"/><circle cx="122.8" cy="121.6" r="2.6" fill="#EF4444"/><circle cx="129.6" cy="125.5" r="2.6" fill="#EF4444"/><circle cx="136.3" cy="129.4" r="2.6" fill="#EF4444"/><circle cx="143.1" cy="133.3" r="2.6" fill="#4B5563"/><circle cx="116.0" cy="126.1" r="2.6" fill="#4B5563"/><circle cx="122.8" cy="130.0" r="2.6" fill="#4B5563"/><circle cx="129.6" cy="133.9" r="2.6" fill="#EF4444"/><circle cx="136.3" cy="137.8" r="2.6" fill="#4B5563"/><circle cx="143.1" cy="141.7" r="2.6" fill="#4B5563"/><circle cx="104.4" cy="104.1" r="5" fill="#6B7280" stroke="#1F2937" stroke-width="2"/><circle cx="154.7" cy="132.9" r="5" fill="#6B7280" stroke="#1F2937" stroke-width="2"/><path d="M95.6 131.0 L163.5 170.0 L163.5 160.0 L95.6 121.0Z" fill="#E6B54A" stroke="#1F2937" stroke-width="3" stroke-linejoin="round"/><rect x="235.3" y="91.0" width="6" height="14" fill="#EF4444" stroke="#1F2937" stroke-width="2"/><rect x="241.4" y="94.5" width="6" height="14" fill="#111827" stroke="#1F2937" stroke-width="2"/><rect x="247.5" y="98.0" width="6" height="14" fill="#FACC15" stroke="#1F2937" stroke-width="2"/><rect x="253.6" y="101.5" width="6" height="14" fill="#111827" stroke="#1F2937" stroke-width="2"/><rect x="259.7" y="105.0" width="6" height="14" fill="#3B82F6" stroke="#1F2937" stroke-width="2"/><ellipse cx="160.0" cy="58.0" rx="5" ry="3" fill="#9CA3AF"/><ellipse cx="267.9" cy="120.0" rx="5" ry="3" fill="#9CA3AF"/><ellipse cx="52.1" cy="120.0" rx="5" ry="3" fill="#9CA3AF"/><ellipse cx="160.0" cy="182.0" rx="5" ry="3" fill="#9CA3AF"/>
</svg>`,
    wappstoBit: `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
<defs><radialGradient id="bg" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#FFF8E7"/><stop offset="1" stop-color="#FFE2B0"/></radialGradient></defs>
<rect width="320" height="240" rx="24" fill="url(#bg)"/>
<ellipse cx="160" cy="212" rx="124" ry="13" fill="#1F2937" opacity=".14"/>
<path d="M46.9 125.0 L168.7 195.0 L168.7 185.0 L46.9 115.0Z" fill="#1E1B3F" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M273.1 135.0 L168.7 195.0 L168.7 185.0 L273.1 125.0Z" fill="#1E1B3F" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M151.3 55.0 L273.1 125.0 L168.7 185.0 L46.9 115.0Z" fill="#2E2A5A" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M126.9 99.0 L173.9 126.0 L173.9 118.0 L126.9 91.0Z" fill="#9CA3AF" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M205.2 108.0 L173.9 126.0 L173.9 118.0 L205.2 100.0Z" fill="#B8BEC6" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M158.3 73.0 L205.2 100.0 L173.9 118.0 L126.9 91.0Z" fill="#D1D5DB" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M205.2 122.0 L227.9 135.0 L227.9 125.0 L205.2 112.0Z" fill="#9CA3AF" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M243.5 126.0 L227.9 135.0 L227.9 125.0 L243.5 116.0Z" fill="#A8AEB6" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M220.9 103.0 L243.5 116.0 L227.9 125.0 L205.2 112.0Z" fill="#C0C4CC" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M107.8 130.0 L165.2 163.0 L165.2 149.0 L107.8 116.0Z" fill="#2A2660" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M187.8 150.0 L165.2 163.0 L165.2 149.0 L187.8 136.0Z" fill="#332E6E" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M130.4 103.0 L187.8 136.0 L165.2 149.0 L107.8 116.0Z" fill="#3F3A7A" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M92.1 149.0 L170.4 194.0 L170.4 172.0 L92.1 127.0Z" fill="#111827" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M182.6 187.0 L170.4 194.0 L170.4 172.0 L182.6 165.0Z" fill="#1F2328" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M104.3 120.0 L182.6 165.0 L170.4 172.0 L92.1 127.0Z" fill="#2B2F36" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><path d="M104.3 126.0 L172.2 165.0 L172.2 101.0 L104.3 62.0Z" fill="#22262D" stroke="#1F2937" stroke-width="5" stroke-linejoin="round"/><circle cx="124.7" cy="87.8" r="2.6" fill="#4B5563"/><circle cx="131.5" cy="91.7" r="2.6" fill="#EF4444"/><circle cx="138.2" cy="95.6" r="2.6" fill="#4B5563"/><circle cx="145.0" cy="99.5" r="2.6" fill="#EF4444"/><circle cx="151.8" cy="103.4" r="2.6" fill="#4B5563"/><circle cx="124.7" cy="96.1" r="2.6" fill="#EF4444"/><circle cx="131.5" cy="100.0" r="2.6" fill="#EF4444"/><circle cx="138.2" cy="103.9" r="2.6" fill="#EF4444"/><circle cx="145.0" cy="107.8" r="2.6" fill="#EF4444"/><circle cx="151.8" cy="111.7" r="2.6" fill="#EF4444"/><circle cx="124.7" cy="104.4" r="2.6" fill="#EF4444"/><circle cx="131.5" cy="108.3" r="2.6" fill="#EF4444"/><circle cx="138.2" cy="112.2" r="2.6" fill="#EF4444"/><circle cx="145.0" cy="116.1" r="2.6" fill="#EF4444"/><circle cx="151.8" cy="120.0" r="2.6" fill="#EF4444"/><circle cx="124.7" cy="112.7" r="2.6" fill="#4B5563"/><circle cx="131.5" cy="116.6" r="2.6" fill="#EF4444"/><circle cx="138.2" cy="120.5" r="2.6" fill="#EF4444"/><circle cx="145.0" cy="124.4" r="2.6" fill="#EF4444"/><circle cx="151.8" cy="128.3" r="2.6" fill="#4B5563"/><circle cx="124.7" cy="121.1" r="2.6" fill="#4B5563"/><circle cx="131.5" cy="125.0" r="2.6" fill="#4B5563"/><circle cx="138.2" cy="128.9" r="2.6" fill="#EF4444"/><circle cx="145.0" cy="132.8" r="2.6" fill="#4B5563"/><circle cx="151.8" cy="136.7" r="2.6" fill="#4B5563"/><circle cx="113.1" cy="99.1" r="5" fill="#6B7280" stroke="#1F2937" stroke-width="2"/><circle cx="163.4" cy="127.9" r="5" fill="#6B7280" stroke="#1F2937" stroke-width="2"/><path d="M104.3 126.0 L172.2 165.0 L172.2 155.0 L104.3 116.0Z" fill="#E6B54A" stroke="#1F2937" stroke-width="3" stroke-linejoin="round"/><path d="M158.3 67.0 l8 4 l-4 -6 l8 4 l-4 -6 l8 4" fill="none" stroke="#E6B54A" stroke-width="2.5"/><defs><linearGradient id="wg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3B82F6"/><stop offset="1" stop-color="#D946EF"/></linearGradient></defs>
<ellipse cx="207.0" cy="137.0" rx="18" ry="11" fill="url(#wg)" stroke="#1F2937" stroke-width="3"/>
<path d="M198.0 134.0 q4 8 9 0 q5 8 9 0" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="151.3" cy="63.0" rx="5" ry="3" fill="#E6B54A"/><ellipse cx="259.2" cy="125.0" rx="5" ry="3" fill="#E6B54A"/><ellipse cx="60.8" cy="115.0" rx="5" ry="3" fill="#E6B54A"/><ellipse cx="168.7" cy="177.0" rx="5" ry="3" fill="#E6B54A"/>
</svg>`,
    keyestudioEsp32: `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
<defs><radialGradient id="bg" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#FFF8E7"/><stop offset="1" stop-color="#FFE2B0"/></radialGradient></defs>
<rect width="320" height="240" rx="24" fill="url(#bg)"/>
<ellipse cx="160" cy="212" rx="124" ry="13" fill="#1F2937" opacity=".14"/>
<g transform="translate(160 120) rotate(-8) translate(-160 -120)">
<g stroke="#1F2937" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
 <rect x="50" y="56" width="220" height="128" rx="10" fill="#22262D"/>
 <rect x="66" y="84" width="104" height="72" rx="4" fill="#D1D5DB"/>
 <rect x="252" y="100" width="30" height="40" rx="4" fill="#C0C4CC"/>
</g>
<rect x="50" y="84" width="16" height="72" fill="#2B2F36" stroke="#1F2937" stroke-width="4"/>
<path d="M54 92h8v8h-8v8h8v8h-8v8h8v8h-8v8h8" fill="none" stroke="#E6B54A" stroke-width="2.5"/>
<rect x="78" y="94" width="80" height="52" rx="3" fill="#E5E7EB" stroke="#9CA3AF" stroke-width="2"/>
<text x="118" y="116" font-family="Arial" font-weight="700" font-size="11" text-anchor="middle" fill="#6B7280">ESP32</text>
<path d="M92 128H144M92 136H130" stroke="#9CA3AF" stroke-width="3" stroke-linecap="round"/>
<rect x="66" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="77" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="88" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="99" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="110" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="121" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="132" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="143" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="154" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="165" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="176" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="187" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="198" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="209" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="220" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="231" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="242" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="253" y="66" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="66" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="77" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="88" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="99" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="110" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="121" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="132" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="143" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="154" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="165" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="176" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="187" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="198" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="209" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="220" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="231" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="242" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/><rect x="253" y="167" width="7" height="7" fill="#E6B54A" stroke="#1F2937" stroke-width="1.5"/>
<rect x="196" y="98" width="30" height="30" rx="3" fill="#111827" stroke="#4B5563" stroke-width="2"/>
<rect x="190" y="140" width="16" height="10" rx="2" fill="#E5E7EB" stroke="#1F2937" stroke-width="2"/><rect x="222" y="140" width="16" height="10" rx="2" fill="#E5E7EB" stroke="#1F2937" stroke-width="2"/>
<circle cx="242" cy="90" r="4" fill="#EF4444"/><circle cx="242" cy="104" r="4" fill="#3B82F6"/>
<path d="M258 110h20M258 120h20M258 130h20" stroke="#9CA3AF" stroke-width="2"/>
<path d="M60 64H120" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.35"/>
</g>
</svg>`,
    legoControlPlus: `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
<defs><radialGradient id="bg" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#FFF8E7"/><stop offset="1" stop-color="#FFE2B0"/></radialGradient></defs>
<rect width="320" height="240" rx="24" fill="url(#bg)"/>
<ellipse cx="160" cy="210" rx="136" ry="13" fill="#1F2937" opacity=".14"/>
<g stroke="#1F2937" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
 <rect x="28" y="62" width="22" height="34" rx="4" fill="#2B2F36"/><rect x="28" y="130" width="22" height="34" rx="4" fill="#2B2F36"/>
 <rect x="270" y="62" width="22" height="34" rx="4" fill="#2B2F36"/><rect x="270" y="130" width="22" height="34" rx="4" fill="#2B2F36"/>
 <rect x="44" y="40" width="232" height="160" rx="22" fill="#3A3F47"/>
 <rect x="66" y="56" width="188" height="128" rx="14" fill="#A0A5A9"/>
 <rect x="94" y="78" width="132" height="84" rx="10" fill="#2B2F36"/>
 <circle cx="160" cy="120" r="22" fill="#2B2F36"/>
</g>
<g fill="#1F2937"><circle cx="58" cy="56" r="0"/></g>
<g fill="#55606B"><circle cx="78" cy="68" r="5"/><circle cx="96" cy="68" r="5"/><circle cx="114" cy="68" r="5"/><circle cx="206" cy="68" r="5"/><circle cx="224" cy="68" r="5"/><circle cx="242" cy="68" r="5"/>
<circle cx="78" cy="172" r="5"/><circle cx="96" cy="172" r="5"/><circle cx="114" cy="172" r="5"/><circle cx="206" cy="172" r="5"/><circle cx="224" cy="172" r="5"/><circle cx="242" cy="172" r="5"/>
<circle cx="78" cy="100" r="5"/><circle cx="78" cy="120" r="5"/><circle cx="78" cy="140" r="5"/><circle cx="242" cy="100" r="5"/><circle cx="242" cy="120" r="5"/><circle cx="242" cy="140" r="5"/></g>
<circle cx="160" cy="120" r="14" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
<circle cx="160" cy="120" r="20" fill="none" stroke="#86EFAC" stroke-width="3" opacity=".9"/>
<g fill="#E5E7EB" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="0"></g>
<rect x="34" y="70" width="10" height="18" rx="2" fill="#111827"/><rect x="34" y="138" width="10" height="18" rx="2" fill="#111827"/>
<rect x="276" y="70" width="10" height="18" rx="2" fill="#111827"/><rect x="276" y="138" width="10" height="18" rx="2" fill="#111827"/>
<path d="M58 52Q62 46 72 46" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/>
<path d="M78 60H140" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45"/>
<path d="M104 88Q108 84 116 84" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"/>
</svg>`
};

// Devices with a supplied picture (device-photos.mjs) use it; the rest keep
// their drawn SVG.
const deviceIconURL = name => {
    if (DEVICE_PHOTOS[name]) return DEVICE_PHOTOS[name];
    const svg = ICONS[name];
    if (!svg) throw new Error(`Unknown device icon: ${name}`);
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

export {deviceIconURL, ICONS as deviceIcons};
