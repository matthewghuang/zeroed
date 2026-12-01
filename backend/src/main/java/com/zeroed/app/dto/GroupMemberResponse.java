package com.zeroed.app.dto;

import com.zeroed.app.models.User;

public record GroupMemberResponse(Long id, String username) {
    public static GroupMemberResponse from(User user) {
        return new GroupMemberResponse(user.getId(), user.getUsername());
    }
}
