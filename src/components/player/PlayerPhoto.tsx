import React, { useState } from 'react';
import { View, Image, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { fontFamily } from '../../core/theme';

interface Props {
  imageUrl?: string;
  playerName: string;
  size?: number;
  teamColor?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return (parts[0]?.[0] ?? '').toUpperCase();
}

export function PlayerPhoto({ imageUrl, playerName, size = 48, teamColor }: Props) {
  const { colors } = useAppTheme();
  const radius = size / 2;
  const fontSize = size * 0.36;
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(!!imageUrl);

  const showImage = imageUrl && !failed;

  if (showImage) {
    return (
      <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden' }}>
        {loading && (
          <View
            style={[
              styles.loadingCircle,
              { width: size, height: size, borderRadius: radius, backgroundColor: colors.border },
            ]}
          />
        )}
        <Image
          source={{ uri: imageUrl, cache: 'force-cache' }}
          style={[
            styles.image,
            { width: size, height: size, borderRadius: radius, backgroundColor: colors.background },
          ]}
          onLoad={() => setLoading(false)}
          onError={() => {
            setFailed(true);
            setLoading(false);
          }}
          accessibilityLabel={`Photo of ${playerName}`}
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.placeholder,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: teamColor || colors.primaryAccent,
        },
      ]}
    >
      <Text style={[styles.initials, { fontSize, color: colors.textWhite }]}>
        {getInitials(playerName)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {},
  loadingCircle: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: fontFamily.bodySemiBold,
    fontWeight: '600' as const,
  },
});
