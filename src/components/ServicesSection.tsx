import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { ServiceName } from '../types';
import { CORE_SERVICES } from '../utils/wheelLogic';

interface ServicesSectionProps {
  onSelectService: (service: ServiceName) => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({
  onSelectService,
}) => {
  return (
    <section
      id="services"
      className="relative py-16 sm:py-24"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8">
        {/* In Services stage, the 3D wheel glides to the left side; float the curvy glass section slab on the right 64% */}
        <div className="lg:ml-auto lg:w-[64%] liquid-glass-slab rounded-[28px] md:rounded-[36px] p-6 sm:p-10">
          <div className="mb-8">
            <div className="pill-thin-glass px-4 py-1.5 text-[10px] sm:text-[11px] font-bold inline-flex items-center mb-3">
              In-House Precision Machining &amp; Restoration
            </div>
            <h2
              className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-obsidian-chrome mb-3"
              style={{ textWrap: 'balance' }}
            >
              Our Services
            </h2>
            <p className="text-sm sm:text-base text-[#27272A] max-w-[60ch]">
              Select any restoration service below to pre-configure your repair quote and connect directly with our workshop engineers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {CORE_SERVICES.map((service) => (
              <button
                key={service.id}
                type="button"
                onClick={() => onSelectService(service.title)}
                className="group text-left liquid-glass-card liquid-glass-interactive rounded-[24px] md:rounded-[28px] p-6 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8860B]"
              >
                <div>
                  <div className="flex items-center justify-between gap-4 mb-4 pb-3 border-b border-black/10 text-xs tabular-nums">
                    <span className="font-display font-extrabold text-satin-gold text-base">
                      {service.number}.
                    </span>
                    <span className="pill-thin-glass px-3 py-1 text-[10px] font-bold text-[#27272A]">
                      {service.precisionMetric} · {service.turnaround}
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-bold text-obsidian-chrome mb-1.5">
                    {service.title}
                  </h3>
                  <p className="text-xs font-bold text-[#B8860B] mb-3">
                    {service.subtitle}
                  </p>
                  <p className="text-sm text-[#27272A] leading-relaxed mb-5">
                    {service.description}
                  </p>
                </div>

                <div>
                  <div className="text-xs text-[#52525B] mb-4 space-y-1.5 border-t border-black/10 pt-3">
                    {service.specs.map((spec, idx) => (
                      <div key={idx} className="flex items-center gap-2 font-medium">
                        <span aria-hidden="true" className="text-[#B8860B] font-bold">·</span>
                        <span>{spec}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-xs font-bold text-[#09090B] group-hover:text-[#B8860B] transition-colors pt-1">
                    <span>Select for Repair Estimate</span>
                    <span className="w-7 h-7 rounded-full bg-[#09090B] text-white group-hover:bg-[#B8860B] flex items-center justify-center transition-colors">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
