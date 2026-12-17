package com.project.chatconnectbackend.config;

import java.io.IOException;

import org.springframework.http.ResponseEntity;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.WebUtils;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;

    private final UserDetailsService userDetailsService;

    @Override
    protected void doFilterInternal(
        @NonNull HttpServletRequest request,
        @NonNull HttpServletResponse response,
        @NonNull FilterChain filterChain
        )throws ServletException, IOException {
        if (request.getRequestURI().startsWith("/api/v1/auth")
                || request.getRequestURI().startsWith("/api/v1/socket")
                || request.getRequestURI().startsWith("/api/v1/health")
                || request.getRequestURI().equals("/ws")
                || request.getRequestURI().startsWith("/ws/")) {
            filterChain.doFilter(request, response);
            return;
        }
        Cookie jwtCookie = WebUtils.getCookie(request, "jwt");
        final String jwtExtractedFromCookie = jwtCookie != null ? jwtCookie.getValue() : null;
        final String jwt;
        final String phoneNumber;
        if (jwtExtractedFromCookie == null) {
            filterChain.doFilter(request, response);
            return;
        }
        jwt = jwtExtractedFromCookie;
        phoneNumber = jwtService.extractUsername(jwt);
        if (phoneNumber != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            final UserDetails userDetails = this.userDetailsService.loadUserByUsername(phoneNumber);
            if (jwtService.isTokenValid(jwt, userDetails)) {
                UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                    userDetails,
                    null,
                    userDetails.getAuthorities()
                );
                authToken.setDetails(
                    new WebAuthenticationDetailsSource().buildDetails(request)
                );
                SecurityContextHolder.getContext().setAuthentication(authToken);
            }
        }
        filterChain.doFilter(request, response);
    }
}