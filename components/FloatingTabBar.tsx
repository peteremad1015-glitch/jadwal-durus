import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useColors } from '@/hooks/useColors';
import { toArabicDigits } from '@/lib/types';
import { ScalePressable } from './AnimatedPrimitives';

export type AppTab = 'schedule' | 'payments';

export function FloatingTabBar({
  activeTab,
  onSelectTab,
  onAddLesson,
  alertCount,
  bottomInset,
}: {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onAddLesson: () => void;
  alertCount: number;
  bottomInset: number;
}) {
  const colors = useColors();
  const indicator = useSharedValue(activeTab === 'schedule' ? 0 : 1);

  useEffect(() => {
    indicator.value = withSpring(activeTab === 'schedule' ? 0 : 1, {
      damping: 20,
      stiffness: 240,
    });
  }, [activeTab, indicator]);

  const tabWidth = 114;

  const pillAnimStyle = useAnimatedStyle(() => ({
    // RTL feel: schedule sits on the right, payments on the left
    transform: [{ translateX: -indicator.value * tabWidth }],
  }));

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          bottom: Math.max(bottomInset, 14) + 8,
        },
      ]}
    >
      <View
        style={[
          styles.dock,
          {
            backgroundColor: colors.glassBg,
            borderColor: colors.glassBorder,
            shadowColor: colors.shadowColor,
          },
        ]}
      >
        <View style={styles.tabsTrack}>
          <Animated.View
            style={[
              styles.activeIndicator,
              {
                width: tabWidth - 8,
                backgroundColor: colors.primarySoft,
                borderColor: colors.isDark
                  ? 'rgba(159, 144, 255, 0.25)'
                  : 'rgba(100, 82, 220, 0.14)',
              },
              pillAnimStyle,
            ]}
          />

          <ScalePressable
            testID="tab-schedule"
            haptic
            scaleTo={0.94}
            onPress={() => onSelectTab('schedule')}
            style={[styles.tabButton, { width: tabWidth }]}
          >
            <Feather
              name="calendar"
              size={18}
              color={
                activeTab === 'schedule' ? colors.primary : colors.mutedForeground
              }
            />
            <Text
              style={[
                styles.tabLabel,
                {
                  color:
                    activeTab === 'schedule'
                      ? colors.primary
                      : colors.mutedForeground,
                },
              ]}
            >
              الجدول
            </Text>
          </ScalePressable>

          <ScalePressable
            testID="tab-payments"
            haptic
            scaleTo={0.94}
            onPress={() => onSelectTab('payments')}
            style={[styles.tabButton, { width: tabWidth }]}
          >
            <View style={styles.iconWithBadge}>
              <Feather
                name="credit-card"
                size={18}
                color={
                  activeTab === 'payments'
                    ? colors.primary
                    : colors.mutedForeground
                }
              />
              {alertCount > 0 ? (
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: colors.destructive,
                      borderColor: colors.card,
                    },
                  ]}
                >
                  <Text style={styles.badgeText}>
                    {toArabicDigits(Math.min(alertCount, 9))}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              style={[
                styles.tabLabel,
                {
                  color:
                    activeTab === 'payments'
                      ? colors.primary
                      : colors.mutedForeground,
                },
              ]}
            >
              المصاريف
            </Text>
          </ScalePressable>
        </View>

        <ScalePressable
          testID="fab-add-lesson"
          haptic
          scaleTo={0.9}
          onPress={onAddLesson}
          style={styles.addWrap}
        >
          <LinearGradient
            colors={[colors.coral, '#E05D52']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.addButton}
          >
            <Feather name="plus" size={22} color="#FFFFFF" />
          </LinearGradient>
        </ScalePressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 50,
  },
  dock: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 28,
    borderWidth: 1,
    gap: 8,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.14,
        shadowRadius: 22,
      },
      android: {
        elevation: 10,
      },
      web: {
        boxShadow: '0 10px 28px rgba(20, 27, 45, 0.14)',
        backdropFilter: 'blur(16px)',
      } as object,
    }),
  },
  tabsTrack: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    right: 4,
    top: 2,
    bottom: 2,
    borderRadius: 20,
    borderWidth: 1,
  },
  tabButton: {
    height: 46,
    borderRadius: 20,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabLabel: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12.5,
  },
  iconWithBadge: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -6,
    left: -8,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.5,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 9,
    color: '#FFFFFF',
  },
  addWrap: {
    borderRadius: 22,
  },
  addButton: {
    width: 46,
    height: 46,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
