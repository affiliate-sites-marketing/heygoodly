package com.heygoodly.portal.modules.role.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "permissions")
public class PermissionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 100)
    public String module;

    @Column(nullable = false, length = 100)
    public String action;

    @Column(nullable = false, unique = true, length = 100)
    public String code;

    @Column(nullable = false, length = 150)
    public String name;

    @Column(length = 500)
    public String description;
}
