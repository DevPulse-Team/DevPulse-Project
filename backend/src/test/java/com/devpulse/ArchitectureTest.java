package com.devpulse;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.springframework.stereotype.Repository;
import org.springframework.web.bind.annotation.RestController;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

@AnalyzeClasses(packages = "com.devpulse", importOptions = ImportOption.DoNotIncludeTests.class)
public class ArchitectureTest {

    @ArchTest
    public static final ArchRule controllers_should_not_depend_on_repositories =
            noClasses().that().areAnnotatedWith(RestController.class)
                    .should().dependOnClassesThat().areAnnotatedWith(Repository.class)
                    .because("Controllers must only call service layer interfaces, never repositories directly")
                    .allowEmptyShould(true);

    @ArchTest
    public static final ArchRule services_should_be_named_service =
            classes().that().resideInAPackage("..service..").and().areTopLevelClasses()
                    .should().haveSimpleNameEndingWith("Service")
                    .orShould().haveSimpleNameEndingWith("Impl")
                    .orShould().haveSimpleNameEndingWith("Queue")
                    .orShould().haveSimpleNameEndingWith("Writer")
                    .orShould().haveSimpleNameEndingWith("Job")
                    .orShould().haveSimpleNameEndingWith("Evaluator")
                    .orShould().haveSimpleNameEndingWith("Policy")
                    .orShould().haveSimpleNameEndingWith("Validator")
                    .allowEmptyShould(true);

    @ArchTest
    public static final ArchRule controllers_should_reside_in_controller_package =
            classes().that().areAnnotatedWith(RestController.class)
                    .should().resideInAPackage("..controller..")
                    .because("Controllers must reside in a controller package")
                    .allowEmptyShould(true);

    @ArchTest
    public static final ArchRule repositories_should_reside_in_repository_package =
            classes().that().areAnnotatedWith(Repository.class)
                    .should().resideInAPackage("..repository..")
                    .because("Repositories must reside in a repository package")
                    .allowEmptyShould(true);
}
