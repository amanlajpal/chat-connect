package com.project.chatconnectbackend.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;

class JwtStompChannelInterceptorTest {

    private final JwtService jwtService = mock(JwtService.class);
    private final UserDetailsService userDetailsService = mock(UserDetailsService.class);
    private final MessageChannel channel = mock(MessageChannel.class);
    private final JwtStompChannelInterceptor interceptor =
            new JwtStompChannelInterceptor(jwtService, userDetailsService);

    @Test
    void authenticatesConnectFrameWithValidBearerToken() {
        UserDetails user = User.withUsername("1234567890")
                .password("unused")
                .authorities("USER")
                .build();
        when(jwtService.extractUsername("valid-token")).thenReturn("1234567890");
        when(userDetailsService.loadUserByUsername("1234567890")).thenReturn(user);
        when(jwtService.isTokenValid("valid-token", user)).thenReturn(true);

        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.addNativeHeader("Authorization", "Bearer valid-token");
        accessor.setLeaveMutable(true);
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        interceptor.preSend(message, channel);

        assertNotNull(accessor.getUser());
        assertEquals("1234567890", accessor.getUser().getName());
        verify(jwtService).isTokenValid("valid-token", user);
    }

    @Test
    void rejectsConnectWithoutBearerToken() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setLeaveMutable(true);
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(
                BadCredentialsException.class,
                () -> interceptor.preSend(message, channel));
    }

    @Test
    void rejectsClientFramesBeforeAuthentication() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);
        accessor.setLeaveMutable(true);
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(
                BadCredentialsException.class,
                () -> interceptor.preSend(message, channel));
    }
}
