import {
  Badge,
  Button,
  CategoryTabs,
  CodeDiffView,
  MetricTile,
  PillBar,
  SecretField,
  SectionHeader,
  StatusBanner,
  SurfaceCard,
  TextField,
} from '@virtual-office/ui-kit';
import { Bot, Check, Code2 } from 'lucide-react';
import { useState } from 'react';

const SAMPLE_DIFF = [
  'diff --git a/packages/ui-kit/src/tokens.css b/packages/ui-kit/src/tokens.css',
  '@@ -1,4 +1,5 @@',
  ' :root {',
  '-  --vo-bg: #141415;',
  '+  --vo-bg: #0b1b32;',
  '+  --vo-surface: #1b2a41;',
  '+  --vo-brand: #4156f6;',
  ' }',
].join('\n');

const SWATCHES = [
  { name: 'Midnight Navy', hex: '#1b2a41', text: '#f9fafb' },
  { name: 'Deep Inset', hex: '#0b1b32', text: '#f9fafb' },
  { name: 'Electric Cobalt', hex: '#4156f6', text: '#f9fafb' },
  { name: 'Vivid Violet', hex: '#8327fc', text: '#f9fafb' },
  { name: 'Cyan Stripe', hex: '#56eaff', text: '#1b2a41' },
  { name: 'Success', hex: '#67e97b', text: '#1b2a41' },
  { name: 'Warning', hex: '#e9c84e', text: '#1b2a41' },
  { name: 'Danger', hex: '#ea6e53', text: '#1b2a41' },
];

export function UiKitGalleryView() {
  const [sampleTab, setSampleTab] = useState('all');
  const [samplePill, setSamplePill] = useState('office');
  const [sampleText, setSampleText] = useState('C:/VirtualHelpers/data/virtual-office.db');
  const [sampleSecret, setSampleSecret] = useState('vo_live_secret_token');

  return (
    <div className="vo-fade-up space-y-8">
      <SurfaceCard elevation="floating" padding="lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge tone="brand" dot>
              @virtual-office/ui-kit
            </Badge>
            <h1 className="vo-display mt-2 text-2xl font-bold text-[#222222]">
              WorkAdventure / WFM Virtual Office Design System
            </h1>
            <p className="vo-content-font mt-1 max-w-2xl text-sm text-[#6A6A6A]">
              Translucent Midnight Navy glass HUD (<code>#1b2a41</code>) over a
              bright interactive chibi canvas, accented with Electric Cobalt{' '}
              <code>#4156f6</code>, Cyan Stripe <code>#56eaff</code>, and
              condensed Oswald headings.
            </p>
          </div>
          <div className="rounded-xl border border-[#EBEBEB] bg-[#F7F7F7] px-4 py-2.5 font-mono text-xs text-[#222222]">
            packages/ui-kit/src/tokens.css
          </div>
        </div>
      </SurfaceCard>

      <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
        <SectionHeader
          title="1. Color Tokens"
          subtitle="WorkAdventure Midnight Navy HUD & Electric Cobalt palette."
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {SWATCHES.map((swatch) => (
            <div
              key={swatch.name}
              className="overflow-hidden rounded-2xl border border-[#EBEBEB]"
            >
              <div
                className="flex h-16 items-end p-2.5 font-mono text-[11px] font-semibold"
                style={{ backgroundColor: swatch.hex, color: swatch.text }}
              >
                {swatch.hex}
              </div>
              <div className="bg-white px-2.5 py-2 text-xs font-semibold text-[#222222]">
                {swatch.name}
              </div>
            </div>
          ))}
        </div>
      </SurfaceCard>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
          <SectionHeader
            title="2. Buttons & Badges"
            subtitle="Brand blue reserved for primary human decisions."
          />
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="brand" leftIcon={<Check className="h-4 w-4" />}>
              Approve (Brand)
            </Button>
            <Button variant="primary">Primary Ink</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="subtle">Subtle</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Badge tone="brand" dot>Brand</Badge>
            <Badge tone="success" dot>Success</Badge>
            <Badge tone="warning" dot>Warning</Badge>
            <Badge tone="danger" dot>Danger</Badge>
            <Badge tone="info">Info</Badge>
            <Badge tone="neutral">Neutral</Badge>
          </div>
        </SurfaceCard>

        <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
          <SectionHeader
            title="3. Navigation & Tabs"
            subtitle="PillBar with numeric counts and CategoryTabs."
          />
          <PillBar
            activeId={samplePill}
            onChange={setSamplePill}
            items={[
              { id: 'office', label: 'Office' },
              { id: 'mail', label: 'Mail', count: 4, badgeTone: 'brand' },
              { id: 'operations', label: 'Operations', count: 2, badgeTone: 'warning' },
            ]}
          />
          <CategoryTabs
            activeId={sampleTab}
            onChange={setSampleTab}
            items={[
              { id: 'all', label: 'All', count: 8 },
              { id: 'agents', label: 'Agents', icon: <Bot className="h-3.5 w-3.5" />, count: 3 },
              { id: 'diffs', label: 'Diffs', icon: <Code2 className="h-3.5 w-3.5" />, count: 5 },
            ]}
          />
        </SurfaceCard>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
          <SectionHeader title="4. Inputs & Banners" />
          <TextField
            label="SQLite Path"
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
          />
          <SecretField
            label="Secret Token"
            value={sampleSecret}
            onChange={(e) => setSampleSecret(e.target.value)}
          />
          <StatusBanner tone="info">
            Tonal surfaces adapt automatically in light and dark themes.
          </StatusBanner>
        </SurfaceCard>

        <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
          <SectionHeader title="5. Metrics & Diffs" />
          <MetricTile
            label="Active Sessions"
            value="6"
            subtitle="Live SSE transcript stream"
            icon={<Bot className="h-5 w-5" />}
            highlight
          />
          <CodeDiffView content={SAMPLE_DIFF} />
        </SurfaceCard>
      </div>
    </div>
  );
}
