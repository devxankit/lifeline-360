/**
 * Web-only building blocks for the enhanced Driver dashboard (HomeScreen):
 * availability card, standby-zone map card and shift-summary cards.
 * Presentation only — every value and handler comes from the existing
 * DriverStore via HomeScreen.
 */
import React from 'react';
import { ActivityIndicator, Pressable, View } from '@/modules/app-kit/rn';
import { MapPin } from 'lucide-react';
import T from '../../components/T';
import { DesignedMap } from '../../components/brand';

/** Dashboard design tokens. */
export const D = {
  blue: '#2563EB',
  teal: '#0F8B83',
  green: '#10B981',
  text: '#172554',
  muted: '#64748B',
  bg: '#F5F8FA',
  card: '#FFFFFF',
  border: '#E2E8F0',
  shadow: '0px 1px 2px rgba(15, 23, 42, 0.04), 0px 6px 18px rgba(15, 23, 42, 0.06)',
};

/* ------------------------------------------------------- Availability */

const SEG_H = 34;
const PAD = 3;

/**
 * Duty switch: an Offline | Online toggle across the full width. Tapping the
 * other side calls the existing toggle; a spinner shows on the side being
 * switched to.
 */
export function AvailabilityCard({ isOnline, busy, onToggle }: { isOnline: boolean; busy: boolean; onToggle: () => void }) {
  const choose = (online: boolean) => {
    if (!busy && online !== isOnline) onToggle();
  };
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Duty status"
      style={{
        flexDirection: 'row',
        padding: PAD,
        borderRadius: 999,
        backgroundColor: D.card,
        borderWidth: 1,
        borderColor: isOnline ? '#A7F3D0' : D.border,
        boxShadow: D.shadow,
        transition: 'border-color 250ms ease',
      }}>
      {/* Sliding highlight */}
      <View
        style={{
          position: 'absolute',
          top: PAD,
          left: PAD,
          width: `calc(50% - ${PAD}px)`,
          height: SEG_H,
          borderRadius: 999,
          backgroundColor: isOnline ? D.green : '#F1F5F9',
          backgroundImage: isOnline ? 'linear-gradient(135deg, #10B981 0%, #0F8B83 100%)' : 'none',
          boxShadow: isOnline ? '0px 4px 10px rgba(16, 185, 129, 0.35)' : 'inset 0px 0px 0px 1px #E2E8F0',
          transform: [{ translateX: isOnline ? '100%' : '0%' }],
          transition: 'transform 250ms cubic-bezier(0.2, 0.8, 0.2, 1), background-color 250ms ease, box-shadow 250ms ease',
        }}
      />
      {[false, true].map((online) => {
        const selected = online === isOnline;
        return (
          <Pressable
            key={online ? 'online' : 'offline'}
            onPress={() => choose(online)}
            disabled={busy}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled: busy }}
            accessibilityLabel={online ? 'Online' : 'Offline'}
            style={({ pressed }: { pressed: boolean }) => ({
              flex: 1,
              height: SEG_H,
              borderRadius: 999,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              opacity: pressed && !selected ? 0.6 : 1,
            })}>
            {busy && !selected ? (
              <ActivityIndicator size={12} color={online ? D.green : D.muted} />
            ) : online && selected ? (
              <View style={{ width: 8, height: 8, alignItems: 'center', justifyContent: 'center' }}>
                <View className="ll-ping" style={{ position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.7)' }} />
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF' }} />
              </View>
            ) : null}
            <T w="bold" size={13.5} color={selected ? (online ? '#FFFFFF' : D.text) : D.muted} style={{ transition: 'color 200ms ease' }}>
              {online ? 'Online' : 'Offline'}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------- Standby zone */

export function StatusPill({ online }: { online: boolean }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 28,
        paddingHorizontal: 10,
        borderRadius: 999,
        backgroundColor: online ? '#ECFDF5' : '#F1F5F9',
        borderWidth: 1,
        borderColor: online ? '#A7F3D0' : D.border,
      }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: online ? D.green : '#94A3B8' }} />
      <T w="bold" size={12} color={online ? '#047857' : D.muted}>
        {online ? 'Online' : 'Offline'}
      </T>
    </View>
  );
}

export function StandbyZoneCard({ isOnline, zone }: { isOnline: boolean; zone: string }) {
  const MAP_H = 250;
  return (
    <View style={{ marginTop: 16, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: D.border, backgroundColor: D.card, boxShadow: D.shadow }}>
      <View style={{ height: MAP_H, width: '100%' }}>
        <DesignedMap height={MAP_H} mode="idle" />
        <View
          style={{
            position: 'absolute',
            left: 12,
            right: 12,
            bottom: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 12,
            borderRadius: 18,
            backgroundColor: 'rgba(255,255,255,0.97)',
            borderWidth: 1,
            borderColor: D.border,
            boxShadow: '0px 8px 24px rgba(15, 23, 42, 0.10)',
          }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#E6F6F4', alignItems: 'center', justifyContent: 'center' }}>
            <MapPin size={20} color={D.teal} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T w="bold" size={14} color={D.text}>
              Current Standby Zone
            </T>
            <T w="semibold" size={12.5} color={D.text} numberOfLines={1} style={{ marginTop: 1, opacity: 0.8 }}>
              {zone}
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: isOnline ? D.green : '#94A3B8' }} />
              <T size={11.5} color={isOnline ? '#047857' : D.muted} numberOfLines={1} style={{ flex: 1 }}>
                {isOnline ? 'GPS signal active' : 'GPS paused while offline'}
              </T>
            </View>
          </View>
          <StatusPill online={isOnline} />
        </View>
      </View>
    </View>
  );
}

/* ------------------------------------------------------- Shift summary */

const TONES = {
  green: { from: '#ECFDF5', border: '#D1FAE5', iconBg: '#D1FAE5', icon: '#059669', sub: '#047857' },
  blue: { from: '#EFF6FF', border: '#DBEAFE', iconBg: '#DBEAFE', icon: D.blue, sub: '#1D4ED8' },
};

/** Headline figure (earnings, trips). Two sit side by side and stack on very narrow phones. */
export function ShiftCard({ tone, label, value, sub, Icon }: { tone: keyof typeof TONES; label: string; value: string; sub: string; Icon: React.ComponentType<any> }) {
  const c = TONES[tone];
  return (
    <View
      style={{
        flex: 1,
        minWidth: 140,
        padding: 16,
        borderRadius: 20,
        backgroundColor: c.from,
        backgroundImage: `linear-gradient(160deg, ${c.from} 0%, #FFFFFF 100%)`,
        borderWidth: 1,
        borderColor: c.border,
        boxShadow: D.shadow,
      }}>
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c.iconBg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={19} color={c.icon} strokeWidth={2.2} />
      </View>
      <T w="bold" size={11} color={D.muted} style={{ marginTop: 14, letterSpacing: 0.6 }}>
        {label}
      </T>
      <T w="extrabold" size={26} color={D.text} style={{ marginTop: 4 }} numberOfLines={1}>
        {value}
      </T>
      <T w="semibold" size={12} color={c.sub} style={{ marginTop: 2 }}>
        {sub}
      </T>
    </View>
  );
}

/** Secondary figure (online time, acceptance rate). */
export function MiniStat({ label, value, sub, Icon, color }: { label: string; value: string; sub: string; Icon: React.ComponentType<any>; color: string }) {
  return (
    <View
      style={{
        flex: 1,
        minWidth: 140,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        borderRadius: 18,
        backgroundColor: D.card,
        borderWidth: 1,
        borderColor: D.border,
        boxShadow: D.shadow,
      }}>
      <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: D.border, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={18} color={color} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T w="bold" size={10.5} color={D.muted} style={{ letterSpacing: 0.4 }}>
          {label}
        </T>
        <T w="extrabold" size={17} color={D.text} numberOfLines={1}>
          {value}
        </T>
        <T size={11} color={D.muted} numberOfLines={1}>
          {sub}
        </T>
      </View>
    </View>
  );
}
