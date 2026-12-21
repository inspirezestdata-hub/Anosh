import React, { useCallback, useRef, useState } from 'react';
import { RefreshControl } from 'react-native';
import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeContext';

export interface PullToRefreshOptions {
  onAfterRefresh?: () => void;
  tintColor?: string;
}

/**
 * Shared pull-to-refresh hook providing a theme-matched RefreshControl
 * for all ScrollView and FlatList screens across Anosh.
 */
export function usePullToRefresh(
  optionsOrCallback?: (() => void) | PullToRefreshOptions,
) {
  const onAfterRefresh =
    typeof optionsOrCallback === 'function'
      ? optionsOrCallback
      : optionsOrCallback?.onAfterRefresh;
  const customTintColor =
    typeof optionsOrCallback === 'function'
      ? undefined
      : optionsOrCallback?.tintColor;

  const { refreshData } = useApp();
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const activeRef = useRef(false);

  const onRefresh = useCallback(async () => {
    if (activeRef.current) return;
    activeRef.current = true;
    setRefreshing(true);
    try {
      await refreshData();
      onAfterRefresh?.();
    } finally {
      activeRef.current = false;
      setRefreshing(false);
    }
  }, [refreshData, onAfterRefresh]);

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={customTintColor ?? colors.primary}
      colors={[colors.primary, colors.skyBlue]}
      progressBackgroundColor={colors.surface}
    />
  );

  return { refreshing, onRefresh, refreshControl };
}
