package com.devpulse.monitor.validation;

import org.springframework.stereotype.Component;

import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.util.Arrays;

/**
 * Validates that an IP address is a public, routable internet address and not
 * a private, loopback, link-local, carrier-grade NAT, or cloud metadata address.
 */
@Component
public class IpAddressPolicy {

    /**
     * Checks if the given InetAddress is safe and public.
     *
     * @param address the resolved IP address
     * @return true if public and routable, false if private/reserved/loopback
     */
    public boolean isPublicRoutableAddress(InetAddress address) {
        if (address == null) {
            return false;
        }

        // Standard Java checks
        if (address.isAnyLocalAddress() ||
            address.isLoopbackAddress() ||
            address.isLinkLocalAddress() ||
            address.isSiteLocalAddress() ||
            address.isMulticastAddress()) {
            return false;
        }

        // Unpack IPv4-mapped or IPv4-compatible IPv6 addresses: ::ffff:x.x.x.x or ::x.x.x.x
        if (address instanceof Inet6Address) {
            byte[] bytes = address.getAddress();
            if (isIpv4MappedOrCompatible(bytes)) {
                try {
                    byte[] ipv4Bytes = Arrays.copyOfRange(bytes, 12, 16);
                    InetAddress unwrappedIpv4 = InetAddress.getByAddress(ipv4Bytes);
                    return isPublicRoutableAddress(unwrappedIpv4);
                } catch (Exception e) {
                    return false;
                }
            }
            return isPublicIpv6((Inet6Address) address);
        } else if (address instanceof Inet4Address) {
            return isPublicIpv4((Inet4Address) address);
        }

        return false;
    }

    private boolean isIpv4MappedOrCompatible(byte[] b) {
        if (b.length != 16) {
            return false;
        }
        // IPv4 compatible: 12 zero bytes followed by 4 IPv4 bytes
        boolean compatiblePrefix = true;
        for (int i = 0; i < 12; i++) {
            if (b[i] != 0) {
                compatiblePrefix = false;
                break;
            }
        }
        if (compatiblePrefix) {
            return true;
        }

        // IPv4 mapped: 10 zero bytes, 2 0xFF bytes, followed by 4 IPv4 bytes
        for (int i = 0; i < 10; i++) {
            if (b[i] != 0) {
                return false;
            }
        }
        return (b[10] == (byte) 0xFF) && (b[11] == (byte) 0xFF);
    }

    private boolean isPublicIpv4(Inet4Address address) {
        byte[] b = address.getAddress();
        int o1 = b[0] & 0xFF;
        int o2 = b[1] & 0xFF;
        int o3 = b[2] & 0xFF;
        int o4 = b[3] & 0xFF;

        // 0.0.0.0/8 (Current network)
        if (o1 == 0) return false;

        // 10.0.0.0/8 (Private-Use)
        if (o1 == 10) return false;

        // 100.64.0.0/10 (Shared Address Space / Carrier-grade NAT: 100.64.0.0 to 100.127.255.255)
        if (o1 == 100 && (o2 >= 64 && o2 <= 127)) return false;

        // 127.0.0.0/8 (Loopback)
        if (o1 == 127) return false;

        // 169.254.0.0/16 (Link Local, including cloud metadata 169.254.169.254)
        if (o1 == 169 && o2 == 254) return false;

        // 172.16.0.0/12 (Private-Use: 172.16.0.0 to 172.31.255.255)
        if (o1 == 172 && (o2 >= 16 && o2 <= 31)) return false;

        // 192.0.0.0/24 (IETF Protocol Assignments)
        if (o1 == 192 && o2 == 0 && o3 == 0) return false;

        // 192.0.2.0/24 (TEST-NET-1)
        if (o1 == 192 && o2 == 0 && o3 == 2) return false;

        // 192.168.0.0/16 (Private-Use)
        if (o1 == 192 && o2 == 168) return false;

        // 198.18.0.0/15 (Benchmarking: 198.18.0.0 to 198.19.255.255)
        if (o1 == 198 && (o2 == 18 || o2 == 19)) return false;

        // 198.51.100.0/24 (TEST-NET-2)
        if (o1 == 198 && o2 == 51 && o3 == 100) return false;

        // 203.0.113.0/24 (TEST-NET-3)
        if (o1 == 203 && o2 == 0 && o3 == 113) return false;

        // 224.0.0.0/4 (Multicast: 224.0.0.0 to 239.255.255.255)
        if (o1 >= 224 && o1 <= 239) return false;

        // 240.0.0.0/4 (Reserved / Future Use)
        if (o1 >= 240) return false;

        // 255.255.255.255/32 (Limited Broadcast)
        if (o1 == 255 && o2 == 255 && o3 == 255 && o4 == 255) return false;

        return true;
    }

    private boolean isPublicIpv6(Inet6Address address) {
        byte[] b = address.getAddress();

        // ::/128 (Unspecified)
        boolean allZero = true;
        for (byte x : b) {
            if (x != 0) {
                allZero = false;
                break;
            }
        }
        if (allZero) return false;

        // ::1/128 (Loopback)
        if (b[15] == 1) {
            boolean first15Zero = true;
            for (int i = 0; i < 15; i++) {
                if (b[i] != 0) {
                    first15Zero = false;
                    break;
                }
            }
            if (first15Zero) return false;
        }

        int firstWord = ((b[0] & 0xFF) << 8) | (b[1] & 0xFF);

        // fc00::/7 (Unique Local Address: fc00.. - fdff..)
        if ((b[0] & 0xFE) == 0xFC) return false;

        // fe80::/10 (Link-Local: fe80.. - febf..)
        if ((b[0] & 0xFF) == 0xFE && (b[1] & 0xC0) == 0x80) return false;

        // ff00::/8 (Multicast)
        if ((b[0] & 0xFF) == 0xFF) return false;

        // 2001:db8::/32 (Documentation)
        if (firstWord == 0x2001) {
            int secondWord = ((b[2] & 0xFF) << 8) | (b[3] & 0xFF);
            if (secondWord == 0x0DB8) return false;
        }

        // 64:ff9b::/96 (NAT64 Prefix)
        if (firstWord == 0x0064) {
            int secondWord = ((b[2] & 0xFF) << 8) | (b[3] & 0xFF);
            if (secondWord == 0xFF9B) return false;
        }

        // 2002::/16 (6to4)
        if (firstWord == 0x2002) return false;

        return true;
    }
}
