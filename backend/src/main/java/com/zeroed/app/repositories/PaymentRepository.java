package com.zeroed.app.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import com.zeroed.app.models.Payment;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    @EntityGraph(attributePaths = {"sender", "recipient"})
    List<Payment> findByGroupId(Long groupId);

    Optional<Payment> findByIdAndGroupId(Long id, Long groupId);
}
