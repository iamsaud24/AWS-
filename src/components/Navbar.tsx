import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { WheelFinishId } from '../types';
import { WHEEL_FINISHES, getFinishPreset } from '../utils/wheelLogic';

interface NavbarProps {
  onQuoteClick: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onQuoteClick }) => {
  return (
    <header className="fixed top-[20px] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[1160px]">
      <div className="liquid-glass-slab rounded-full flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-7 h-14 sm:h-16">
        {/* Zone 1: Single text wordmark in Deep Obsidian Chrome + Satin Champagne Gold */}
        <a
          href="#hero"
          className="font-display text-base sm:text-xl font-extrabold tracking-[-0.03em] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8860B] rounded-full px-1"
        >
          <span className="text-obsidian-chrome">ALLOY WHEEL </span>
          <span className="text-satin-gold">WORKS</span>
        </a>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6 lg:gap-8 text-sm font-semibold text-[#27272A]"
        >
          <a
            href="#services"
            className="hover:text-[#B8860B] transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Services
          </a>
          <a
            href="#our-work"
            className="hover:text-[#B8860B] transition-colors whitespace-nowrap shrink-0 py-1"
          >
            OUR WORK
          </a>
          <a
            href="#reviews"
            className="hover:text-[#B8860B] transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Reviews
          </a>
          <a
            href="#contact"
            className="hover:text-[#B8860B] transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Contact Us
          </a>
        </nav>

        {/* Zone 3: 1 sleek obsidian-black pill primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onQuoteClick}
            className="btn-obsidian-pill px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8860B]"
          >
            Get Repair Quote
          </button>
        </div>
      </div>
    </header>
  );
};

interface FloatingFinishDockProps {
  activeFinish: WheelFinishId;
  onSelectFinish: (id: WheelFinishId) => void;
}

export const FloatingFinishDock: React.FC<FloatingFinishDockProps> = ({
  activeFinish,
  onSelectFinish,
}) => {
  const [collapsed, setCollapsed] = useState(true);
  const currentPreset = getFinishPreset(activeFinish);

  return (
    <div
      aria-label="3D Wheel Finish Selector Dock"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[94vw] flex flex-col items-center gap-2"
    >
      {!collapsed && (
        <div className="liquid-glass-slab rounded-full px-3 py-2 flex items-center gap-1.5 overflow-x-auto max-w-[92vw]">
          {WHEEL_FINISHES.map((finish) => {
            const isSelected = finish.id === activeFinish;
            return (
              <button
                key={finish.id}
                type="button"
                onClick={() => onSelectFinish(finish.id)}
                aria-pressed={isSelected}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                  isSelected
                    ? 'bg-[#09090B] text-white border-[#09090B] shadow-md'
                    : 'bg-white/60 text-[#27272A] border-white/80 hover:bg-white/90 hover:text-[#09090B]'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${finish.swatchHex} 60%, ${finish.secondarySwatchHex} 60%)`,
                  }}
                />
                <span>{finish.shortLabel}</span>
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        aria-expanded={!collapsed}
        className="liquid-glass-slab rounded-full flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#52525B] hover:text-[#09090B] cursor-pointer transition-all whitespace-nowrap"
      >
        <span>3D Finish:</span>
        <span className="text-[#09090B] font-bold">{currentPreset.shortLabel}</span>
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5 text-[#B8860B]" />
            <span className="sr-only">Show Finish Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5 text-[#B8860B]" />
            <span className="sr-only">Hide Finish Controls</span>
          </>
        )}
      </button>
    </div>
  );
};
