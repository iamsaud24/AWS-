import React from 'react';
import { ArrowUpRight, MessageSquare, Check } from 'lucide-react';
import { WheelFinishId } from '../types';
import {
  SHOP_WHATSAPP_NUMBER,
  WHEEL_FINISHES,
  getFinishPreset,
} from '../utils/wheelLogic';

interface HeroSectionProps {
  activeFinish: WheelFinishId;
  onSelectFinish: (finish: WheelFinishId) => void;
  onGetQuoteClick: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  activeFinish,
  onSelectFinish,
  onGetQuoteClick,
}) => {
  const currentPreset = getFinishPreset(activeFinish);
  const directWhatsAppUrl = `https://wa.me/${SHOP_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    'Hello Alloy Wheel Works, I would like a quote for alloy wheel restoration / repair.'
  )}`;

  return (
    <section
      id="hero"
      className="relative min-h-screen pt-28 pb-16 sm:pb-24 flex items-center"
    >
      <div className="max-w-[1400px] mx-auto w-full px-4 sm:px-8">
        {/* Left-aligned curvy floating liquid-glass slab leaving right negative space 100% open for the 3D Hero Wheel */}
        <div className="max-w-[560px] liquid-glass-slab rounded-[28px] md:rounded-[36px] p-6 sm:p-9">
          <div className="pill-thin-glass px-4 py-1.5 text-[10px] sm:text-[11px] font-bold inline-flex items-center mb-4">
            Precision CNC Diamond Cut · Structural Truing
          </div>

          <h1
            className="font-display font-extrabold tracking-[-0.03em] leading-[1.05] mb-5"
            style={{ fontSize: 'clamp(2.2rem, 3.6vw, 3.35rem)', textWrap: 'balance' }}
          >
            <span className="text-obsidian-chrome">ALLOY WHEEL </span>
            <span className="text-satin-gold">WORKS</span>
            <span className="text-obsidian-chrome"> — Precision </span>
            <span className="text-satin-gold">CNC</span>
            <span className="text-obsidian-chrome"> Restoration.</span>
          </h1>

          <p className="text-[#27272A] text-base sm:text-lg leading-relaxed mb-7 max-w-[54ch]">
            From laser-probed CNC Diamond Cut lathe finishing and hydraulic bend straightening to 3-piece mesh assembly and certified pre-owned alloy sets—crafted to sub-millimeter tolerances.
          </p>

          {/* Primary CTAs — Full Pill Shapes */}
          <div className="flex flex-wrap items-center gap-3.5 mb-8">
            <button
              type="button"
              onClick={onGetQuoteClick}
              className="btn-obsidian-pill px-6 py-3.5 text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Get Repair Quote</span>
              <ArrowUpRight className="w-4 h-4 text-[#C8A24A]" />
            </button>

            <a
              href={directWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-glass-pill px-6 py-3.5 text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-4 h-4 text-[#B8860B]" />
              <span>WhatsApp Us</span>
            </a>
          </div>

          {/* Live 3D Finish Color Palette — Curvy Floating Glass Card with Pill Swatches */}
          <div className="liquid-glass-card rounded-[24px] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 pb-3 border-b border-black/10">
              <div>
                <h2 className="font-display text-sm font-bold text-obsidian-chrome">
                  Live 3D Wheel Finish Configurator
                </h2>
                <p className="text-xs text-[#52525B] mt-0.5">
                  Move cursor to inspect specular lip reflections · Select a custom finish below
                </p>
              </div>
              <span className="pill-thin-glass px-3 py-1 text-[10px] font-bold">
                {currentPreset.shortLabel}
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Live Finish Color Palette"
              className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3.5"
            >
              {WHEEL_FINISHES.map((finish) => {
                const isSelected = finish.id === activeFinish;
                return (
                  <button
                    key={finish.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => onSelectFinish(finish.id)}
                    className={`group flex items-center gap-2 px-3 py-2 rounded-full text-left transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-[#09090B] border-[#09090B] text-white shadow-md -translate-y-0.5'
                        : 'bg-white/65 border-white/90 text-[#27272A] hover:bg-white/95 hover:border-[#C8A24A] hover:-translate-y-0.5'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/20 shrink-0 flex items-center justify-center shadow-inner"
                      style={{
                        background: `linear-gradient(135deg, ${finish.swatchHex} 58%, ${finish.secondarySwatchHex} 58%)`,
                      }}
                    >
                      {isSelected && (
                        <Check className="w-2.5 h-2.5 text-white drop-shadow" />
                      )}
                    </span>
                    <span className="text-[11px] font-semibold whitespace-nowrap">
                      {finish.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[#52525B] leading-relaxed">
              <strong className="text-[#09090B] font-bold">{currentPreset.name}:</strong>{' '}
              {currentPreset.description}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
