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
  VO_TOKENS,
} from '@virtual-office/ui-kit';
import {
  Bot,
  Check,
  Code2,
  Compass,
  Palette,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';

const SAMPLE_DIFF = [
  'diff --git a/packages/ui-kit/src/tokens.css b/packages/ui-kit/src/tokens.css',
  '@@ -1,4 +1,5 @@',
  ' :root {',
  '-  --vo-bg: #020617;',
  '+  --vo-bg: #ffffff;',
  '+  --vo-brand: #ff385c;',
  ' }',
].join('\n');

const SWATCHES = [
  { name: 'Canvas', hex: VO_TOKENS.colors.bg, text: '#222222' },
  { name: 'Warm Fog', hex: VO_TOKENS.colors.surface, text: '#222222' },
  { name: 'Charcoal Ink', hex: VO_TOKENS.colors.ink, text: '#ffffff' },
  { name: 'Secondary Ink', hex: VO_TOKENS.colors.inkSecondary, text: '#ffffff' },
  { name: 'Rausch Coral', hex: VO_TOKENS.colors.brand, text: '#ffffff' },
  { name: 'Success Green', hex: VO_TOKENS.colors.success, text: '#ffffff' },
  { name: 'Amber Warn', hex: VO_TOKENS.colors.warning, text: '#ffffff' },
  { name: 'Danger Rose', hex: VO_TOKENS.colors.danger, text: '#ffffff' },
];

export function UiKitGalleryView() {
  const [sampleTab, setSampleTab] = useState('all');
  const [samplePill, setSamplePill] = useState('stays');
  const [sampleText, setSampleText] = useState('C:/VirtualHelpers/data/virtual-office.db');
  const [sampleSecret, setSampleSecret] = useState('rausch_live_secret_token');

  return (
    <div className="vo-fade-up space-y-8">
      <SurfaceCard elevation="floating" padding="lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge tone="brand" dot>
              @virtual-office/ui-kit
            </Badge>
            <h1 className="vo-display mt-2 text-2xl font-bold text-[#222222]">
              Virtual Office Design System: Borderless Tonal Craft
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#6A6A6A]">
              Shared tokens and React primitives imported by every tool in{' '}
              <code>apps/*</code>. Pure daylight canvas, warm fog surfaces,
              hairline dividers, Plus Jakarta Sans display typography, and
              restrained Rausch coral CTAs.
            </p>
          </div>
          <div className="rounded-xl border border-[#EBEBEB] bg-[#F7F7F7] px-4 py-2.5 font-mono text-xs text-[#222222]">
            packages/ui-kit/DESIGN_SYSTEM.md
          </div>
        </div>
      </SurfaceCard>

      {/* Color Swatches */}
      <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
        <SectionHeader
          title="1. Color Tokens"
          subtitle="Defined in packages/ui-kit/src/tokens.css and VO_TOKENS."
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

      {/* Buttons & Badges */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
          <SectionHeader
            title="2. Buttons & Pill Actions"
            subtitle="Brand gradient reserved for primary human decisions."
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
          <div className="flex flex-wrap items-center gap-2.5 border-t border-[#EBEBEB] pt-4">
            <Button variant="brand" pill size="sm">
              Pill Small
            </Button>
            <Button variant="secondary" pill size="md">
              Pill Medium
            </Button>
            <Button variant="subtle" pill size="lg">
              Pill Large
            </Button>
          </div>
        </SurfaceCard>

        <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
          <SectionHeader
            title="3. Navigation & Badges"
            subtitle="Floating PillBar, underline CategoryTabs, and soft status pills."
          />
          <div>
            <PillBar
              activeId={samplePill}
              onChange={setSamplePill}
              items={[
                { id: 'stays', label: 'Control Room' },
                { id: 'experiences', label: 'Env Setup', dot: true },
                { id: 'online', label: 'Telemetry' },
              ]}
            />
          </div>
          <CategoryTabs
            activeId={sampleTab}
            onChange={setSampleTab}
            items={[
              {
                id: 'all',
                label: 'Explore',
                icon: <Compass className="h-4 w-4" />,
                count: 12,
              },
              {
                id: 'agents',
                label: 'Agents',
                icon: <Bot className="h-4 w-4" />,
                count: 4,
              },
              {
                id: 'security',
                label: 'HITL Gate',
                icon: <ShieldCheck className="h-4 w-4" />,
              },
              {
                id: 'design',
                label: 'Tokens',
                icon: <Palette className="h-4 w-4" />,
              },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <Badge tone="neutral">Neutral</Badge>
            <Badge tone="brand" dot>
              Brand Attention
            </Badge>
            <Badge tone="success" dot>
              Approved
            </Badge>
            <Badge tone="warning" dot>
              Pending Review
            </Badge>
            <Badge tone="danger" dot>
              Rejected
            </Badge>
            <Badge tone="info">Executed</Badge>
          </div>
        </SurfaceCard>
      </div>

      {/* Elevation Ladder & Form Controls */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
          <SectionHeader
            title="4. Elevation Ladder & MetricTile"
            subtitle="Flat, Subtle, Tinted (#F7F7F7), and Floating Decision Cards."
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SurfaceCard elevation="flat" padding="sm">
              <p className="text-xs font-semibold text-[#222222]">Flat Card</p>
              <p className="mt-1 text-xs text-[#6A6A6A]">
                1px #EBEBEB border on white
              </p>
            </SurfaceCard>
            <SurfaceCard elevation="tinted" padding="sm">
              <p className="text-xs font-semibold text-[#222222]">Tinted Card</p>
              <p className="mt-1 text-xs text-[#6A6A6A]">
                Warm fog #F7F7F7 fill
              </p>
            </SurfaceCard>
            <SurfaceCard elevation="subtle" padding="sm">
              <p className="text-xs font-semibold text-[#222222]">Subtle Card</p>
              <p className="mt-1 text-xs text-[#6A6A6A]">
                Resting ambient shadow
              </p>
            </SurfaceCard>
            <SurfaceCard elevation="floating" padding="sm">
              <p className="text-xs font-semibold text-[#222222]">
                Floating Card
              </p>
              <p className="mt-1 text-xs text-[#6A6A6A]">
                Sticky reservation elevation
              </p>
            </SurfaceCard>
          </div>

          <MetricTile
            label="Sample MetricTile"
            value="$0.0118"
            subtitle="1,840 input · 420 output tokens"
            icon={<Sparkles className="h-5 w-5" />}
            highlight
          />
        </SurfaceCard>

        <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
          <SectionHeader
            title="5. Inputs, Banners & Diff Preview"
            subtitle="Tall rounded inputs, soft banners, and daylight diff viewer."
          />
          <TextField
            label="TextField (Monospace)"
            monospace
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            hint="Use absolute paths so all monorepo services share one SQLite file."
          />
          <SecretField
            label="SecretField (Built-in Reveal Toggle)"
            value={sampleSecret}
            onChange={(e) => setSampleSecret(e.target.value)}
          />
          <StatusBanner tone="success">
            StatusBanner: Saved .env atomically without logging secret values.
          </StatusBanner>
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#222222]">
              <Code2 className="h-3.5 w-3.5" /> CodeDiffView
            </span>
            <CodeDiffView content={SAMPLE_DIFF} />
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
